const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("DecentralizedVoting", () => {
  let voting;
  let owner, alice, bob, carol;

  const nowPlus = (secs) => Math.floor(Date.now() / 1000) + secs;

  beforeEach(async () => {
    [owner, alice, bob, carol] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("DecentralizedVoting");
    voting = await Factory.deploy();
  });

  // ──────────────────────────────────────────────
  // Election lifecycle
  // ──────────────────────────────────────────────
  describe("Election creation", () => {
    it("creates an election and emits event", async () => {
      const start = nowPlus(60);
      const end   = nowPlus(3600);

      await expect(
        voting.createElection("Test", "Desc", start, end, false, false)
      ).to.emit(voting, "ElectionCreated").withArgs(1, "Test", start, end, owner.address);

      const e = await voting.getElection(1);
      expect(e.title).to.equal("Test");
      expect(e.status).to.equal(0); // Pending
    });

    it("reverts on invalid time range", async () => {
      await expect(
        voting.createElection("Bad", "Desc", nowPlus(3600), nowPlus(60), false, false)
      ).to.be.revertedWithCustomError(voting, "InvalidTimeRange");
    });
  });

  describe("Candidate management", () => {
    beforeEach(async () => {
      await voting.createElection("E1", "Desc", nowPlus(60), nowPlus(3600), false, false);
    });

    it("adds candidates", async () => {
      await voting.addCandidate(1, "Alice", "Bio", "ipfs://abc");
      await voting.addCandidate(1, "Bob", "Bio", "ipfs://def");
      const e = await voting.getElection(1);
      expect(e.candidateCount).to.equal(2);
    });

    it("rejects non-creator adding candidate", async () => {
      await expect(
        voting.connect(alice).addCandidate(1, "Alice", "Bio", "")
      ).to.be.revertedWithCustomError(voting, "UnauthorizedCaller");
    });
  });

  describe("Voting flow", () => {
    let electionId;

    beforeEach(async () => {
      const start = nowPlus(5);
      const end   = nowPlus(3600);
      await voting.createElection("Vote", "Desc", start, end, false, false);
      electionId = 1;
      await voting.addCandidate(electionId, "Alice", "Bio", "");
      await voting.addCandidate(electionId, "Bob",   "Bio", "");
      await voting.activateElection(electionId);
      await time.increase(10); // move past startTime
    });

    it("casts a vote and increments count", async () => {
      await expect(voting.connect(alice).castVote(electionId, 1))
        .to.emit(voting, "VoteCast").withArgs(electionId, 1, alice.address);

      const c = await voting.getCandidate(electionId, 1);
      expect(c.voteCount).to.equal(1);
    });

    it("prevents double voting", async () => {
      await voting.connect(alice).castVote(electionId, 1);
      await expect(
        voting.connect(alice).castVote(electionId, 2)
      ).to.be.revertedWithCustomError(voting, "AlreadyVoted");
    });

    it("rejects invalid candidate", async () => {
      await expect(
        voting.connect(alice).castVote(electionId, 999)
      ).to.be.revertedWithCustomError(voting, "InvalidCandidate");
    });
  });

  describe("Delegation", () => {
    let electionId;

    beforeEach(async () => {
      await voting.createElection("DelegateElection", "Desc", nowPlus(5), nowPlus(3600), true, false);
      electionId = 1;
      await voting.addCandidate(electionId, "X", "Bio", "");
      await voting.addCandidate(electionId, "Y", "Bio", "");
      await voting.activateElection(electionId);
      await time.increase(10);
    });

    it("allows delegation", async () => {
      await expect(voting.connect(alice).delegateVote(electionId, bob.address))
        .to.emit(voting, "VoteDelegated").withArgs(electionId, alice.address, bob.address);
    });

    it("prevents self-delegation", async () => {
      await expect(
        voting.connect(alice).delegateVote(electionId, alice.address)
      ).to.be.revertedWithCustomError(voting, "SelfDelegation");
    });
  });

  describe("Winner determination", () => {
    it("returns correct winner after close", async () => {
      const start = nowPlus(5);
      const end   = nowPlus(30);
      await voting.createElection("Final", "Desc", start, end, false, false);
      await voting.addCandidate(1, "A", "", "");
      await voting.addCandidate(1, "B", "", "");
      await voting.activateElection(1);
      await time.increase(10);

      await voting.connect(alice).castVote(1, 1);
      await voting.connect(bob).castVote(1, 1);
      await voting.connect(carol).castVote(1, 2);

      await time.increase(30);
      await voting.closeElection(1);

      const [winnerId, votes] = await voting.getWinner(1);
      expect(winnerId).to.equal(1);
      expect(votes).to.equal(2);
    });
  });

  describe("Admin controls", () => {
    it("owner can pause and unpause", async () => {
      await voting.pause();
      await expect(
        voting.createElection("X", "Y", nowPlus(60), nowPlus(3600), false, false)
      ).to.be.revertedWithCustomError(voting, "EnforcedPause");
      await voting.unpause();
    });

    it("owner can cancel election", async () => {
      await voting.createElection("E", "D", nowPlus(60), nowPlus(3600), false, false);
      await voting.cancelElection(1);
      const e = await voting.getElection(1);
      expect(e.status).to.equal(3); // Cancelled
    });
  });
});
