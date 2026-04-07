// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title DecentralizedVoting
 * @notice A production-grade on-chain voting system with proposals, delegation, and time-locked elections.
 * @dev Integrates with an off-chain backend via events. All state-changing actions are guarded.
 */
contract DecentralizedVoting is Ownable, ReentrancyGuard, Pausable {
    // ─────────────────────────────────────────────
    // Types
    // ─────────────────────────────────────────────

    enum ElectionStatus {
        Pending,   // created, not yet started
        Active,    // open for votes
        Closed,    // voting ended, results tallied
        Cancelled  // admin cancelled
    }

    struct Candidate {
        uint256 id;
        string  name;
        string  description;
        string  imageHash;   // IPFS CID
        uint256 voteCount;
        bool    isActive;
    }

    struct Election {
        uint256        id;
        string         title;
        string         description;
        uint256        startTime;
        uint256        endTime;
        ElectionStatus status;
        uint256        totalVotes;
        uint256        candidateCount;
        bool           allowDelegation;
        address        creator;
    }

    // ─────────────────────────────────────────────
    // State
    // ─────────────────────────────────────────────

    uint256 private _electionIdCounter;
    uint256 private _candidateIdCounter;

    /// electionId => Election
    mapping(uint256 => Election) public elections;

    /// electionId => candidateId => Candidate
    mapping(uint256 => mapping(uint256 => Candidate)) public candidates;

    /// electionId => voter address => has voted
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    /// electionId => voter address => candidateId they voted for
    mapping(uint256 => mapping(address => uint256)) public voterChoice;

    /// electionId => voter address => delegate address
    mapping(uint256 => mapping(address => address)) public delegations;

    /// electionId => voter address => is registered (allow-list mode)
    mapping(uint256 => mapping(address => bool)) public isRegisteredVoter;

    /// electionId => uses allow-list
    mapping(uint256 => bool) public requiresRegistration;

    // ─────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────

    event ElectionCreated(
        uint256 indexed electionId,
        string title,
        uint256 startTime,
        uint256 endTime,
        address indexed creator
    );
    event CandidateAdded(uint256 indexed electionId, uint256 indexed candidateId, string name);
    event VoteCast(uint256 indexed electionId, uint256 indexed candidateId, address indexed voter);
    event VoteDelegated(uint256 indexed electionId, address indexed from, address indexed to);
    event ElectionStatusChanged(uint256 indexed electionId, ElectionStatus newStatus);
    event VoterRegistered(uint256 indexed electionId, address indexed voter);

    // ─────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────

    error ElectionNotFound(uint256 electionId);
    error ElectionNotActive(uint256 electionId, ElectionStatus status);
    error AlreadyVoted(uint256 electionId, address voter);
    error InvalidCandidate(uint256 electionId, uint256 candidateId);
    error InvalidTimeRange(uint256 startTime, uint256 endTime);
    error VoterNotRegistered(uint256 electionId, address voter);
    error DelegationNotAllowed(uint256 electionId);
    error SelfDelegation(address voter);
    error ElectionStillActive(uint256 electionId);
    error UnauthorizedCaller(address caller);

    // ─────────────────────────────────────────────
    // Modifiers
    // ─────────────────────────────────────────────

    modifier electionExists(uint256 electionId) {
        if (elections[electionId].id == 0) revert ElectionNotFound(electionId);
        _;
    }

    modifier onlyActiveElection(uint256 electionId) {
        Election storage e = elections[electionId];
        if (
            e.status != ElectionStatus.Active ||
            block.timestamp < e.startTime ||
            block.timestamp > e.endTime
        ) revert ElectionNotActive(electionId, e.status);
        _;
    }

    modifier onlyElectionCreator(uint256 electionId) {
        if (elections[electionId].creator != msg.sender && owner() != msg.sender)
            revert UnauthorizedCaller(msg.sender);
        _;
    }

    // ─────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────

    constructor() Ownable(msg.sender) {}

    // ─────────────────────────────────────────────
    // Election Management
    // ─────────────────────────────────────────────

    /**
     * @notice Create a new election.
     * @param title           Short name.
     * @param description     Human-readable details.
     * @param startTime       Unix timestamp when voting opens.
     * @param endTime         Unix timestamp when voting closes.
     * @param allowDelegation Whether voters may delegate their vote.
     * @param restricted      If true, only registered addresses may vote.
     */
    function createElection(
        string calldata title,
        string calldata description,
        uint256 startTime,
        uint256 endTime,
        bool allowDelegation,
        bool restricted
    ) external whenNotPaused returns (uint256 electionId) {
        if (startTime >= endTime || startTime < block.timestamp)
            revert InvalidTimeRange(startTime, endTime);

        unchecked { _electionIdCounter++; }
        electionId = _electionIdCounter;

        elections[electionId] = Election({
            id:              electionId,
            title:           title,
            description:     description,
            startTime:       startTime,
            endTime:         endTime,
            status:          ElectionStatus.Pending,
            totalVotes:      0,
            candidateCount:  0,
            allowDelegation: allowDelegation,
            creator:         msg.sender
        });

        requiresRegistration[electionId] = restricted;

        emit ElectionCreated(electionId, title, startTime, endTime, msg.sender);
    }

    /**
     * @notice Add a candidate to a Pending election.
     */
    function addCandidate(
        uint256 electionId,
        string calldata name,
        string calldata description,
        string calldata imageHash
    )
        external
        electionExists(electionId)
        onlyElectionCreator(electionId)
        whenNotPaused
        returns (uint256 candidateId)
    {
        Election storage e = elections[electionId];
        require(e.status == ElectionStatus.Pending, "Election already started");

        unchecked { _candidateIdCounter++; }
        candidateId = _candidateIdCounter;

        candidates[electionId][candidateId] = Candidate({
            id:          candidateId,
            name:        name,
            description: description,
            imageHash:   imageHash,
            voteCount:   0,
            isActive:    true
        });

        unchecked { e.candidateCount++; }
        emit CandidateAdded(electionId, candidateId, name);
    }

    /**
     * @notice Transition a Pending election to Active.
     */
    function activateElection(uint256 electionId)
        external
        electionExists(electionId)
        onlyElectionCreator(electionId)
    {
        Election storage e = elections[electionId];
        require(e.status == ElectionStatus.Pending, "Cannot activate");
        require(e.candidateCount >= 2, "Need at least 2 candidates");
        e.status = ElectionStatus.Active;
        emit ElectionStatusChanged(electionId, ElectionStatus.Active);
    }

    /**
     * @notice Close an election after its endTime has passed.
     */
    function closeElection(uint256 electionId)
        external
        electionExists(electionId)
        onlyElectionCreator(electionId)
    {
        Election storage e = elections[electionId];
        if (block.timestamp <= e.endTime) revert ElectionStillActive(electionId);
        require(e.status == ElectionStatus.Active, "Not active");
        e.status = ElectionStatus.Closed;
        emit ElectionStatusChanged(electionId, ElectionStatus.Closed);
    }

    /**
     * @notice Owner can cancel any election.
     */
    function cancelElection(uint256 electionId)
        external
        electionExists(electionId)
        onlyOwner
    {
        Election storage e = elections[electionId];
        require(
            e.status == ElectionStatus.Pending || e.status == ElectionStatus.Active,
            "Already finalised"
        );
        e.status = ElectionStatus.Cancelled;
        emit ElectionStatusChanged(electionId, ElectionStatus.Cancelled);
    }

    // ─────────────────────────────────────────────
    // Voter Registration
    // ─────────────────────────────────────────────

    /**
     * @notice Batch-register voters for a restricted election.
     */
    function registerVoters(uint256 electionId, address[] calldata voters)
        external
        electionExists(electionId)
        onlyElectionCreator(electionId)
    {
        require(requiresRegistration[electionId], "Open election");
        for (uint256 i; i < voters.length; ) {
            isRegisteredVoter[electionId][voters[i]] = true;
            emit VoterRegistered(electionId, voters[i]);
            unchecked { i++; }
        }
    }

    // ─────────────────────────────────────────────
    // Voting
    // ─────────────────────────────────────────────

    /**
     * @notice Cast a vote for a candidate.
     */
    function castVote(uint256 electionId, uint256 candidateId)
        external
        nonReentrant
        whenNotPaused
        electionExists(electionId)
        onlyActiveElection(electionId)
    {
        address voter = msg.sender;

        if (requiresRegistration[electionId] && !isRegisteredVoter[electionId][voter])
            revert VoterNotRegistered(electionId, voter);

        if (hasVoted[electionId][voter])
            revert AlreadyVoted(electionId, voter);

        Candidate storage c = candidates[electionId][candidateId];
        if (c.id == 0 || !c.isActive)
            revert InvalidCandidate(electionId, candidateId);

        hasVoted[electionId][voter]    = true;
        voterChoice[electionId][voter] = candidateId;

        unchecked {
            c.voteCount++;
            elections[electionId].totalVotes++;
        }

        emit VoteCast(electionId, candidateId, voter);
    }

    /**
     * @notice Delegate your vote to another address.
     */
    function delegateVote(uint256 electionId, address to)
        external
        nonReentrant
        whenNotPaused
        electionExists(electionId)
        onlyActiveElection(electionId)
    {
        if (!elections[electionId].allowDelegation)
            revert DelegationNotAllowed(electionId);
        if (to == msg.sender) revert SelfDelegation(msg.sender);
        if (hasVoted[electionId][msg.sender])
            revert AlreadyVoted(electionId, msg.sender);

        // Mark delegator as having acted
        hasVoted[electionId][msg.sender] = true;
        delegations[electionId][msg.sender] = to;

        emit VoteDelegated(electionId, msg.sender, to);
    }

    // ─────────────────────────────────────────────
    // Views
    // ─────────────────────────────────────────────

    function getElection(uint256 electionId)
        external
        view
        electionExists(electionId)
        returns (Election memory)
    {
        return elections[electionId];
    }

    function getCandidate(uint256 electionId, uint256 candidateId)
        external
        view
        returns (Candidate memory)
    {
        return candidates[electionId][candidateId];
    }

    /**
     * @notice Return all candidates for an election.
     */
    function getCandidates(uint256 electionId)
        external
        view
        electionExists(electionId)
        returns (Candidate[] memory result)
    {
        uint256 count = elections[electionId].candidateCount;
        result = new Candidate[](count);
        for (uint256 i = 1; i <= count; i++) {
            result[i - 1] = candidates[electionId][i];
        }
    }

    /**
     * @notice Return the leading candidate id and vote count.
     */
    function getWinner(uint256 electionId)
        external
        view
        electionExists(electionId)
        returns (uint256 winnerId, uint256 winnerVotes)
    {
        require(
            elections[electionId].status == ElectionStatus.Closed,
            "Election not closed"
        );
        uint256 count = elections[electionId].candidateCount;
        for (uint256 i = 1; i <= count; i++) {
            if (candidates[electionId][i].voteCount > winnerVotes) {
                winnerVotes = candidates[electionId][i].voteCount;
                winnerId    = i;
            }
        }
    }

    function totalElections() external view returns (uint256) {
        return _electionIdCounter;
    }

    // ─────────────────────────────────────────────
    // Admin
    // ─────────────────────────────────────────────

    function pause()   external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
