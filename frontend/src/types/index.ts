export interface User {
  id:            string;
  email:         string;
  displayName:   string | null;
  role:          "ADMIN" | "ORGANIZER" | "VOTER";
  walletAddress: string | null;
  avatarUrl:     string | null;
  createdAt:     string;
}

export interface Candidate {
  id:          string;
  electionId:  string;
  contractId:  number;
  name:        string;
  description: string;
  imageUrl:    string | null;
  imageHash:   string | null;
  voteCount:   number;
}

export interface Election {
  id:             string;
  contractId:     number;
  title:          string;
  description:    string;
  bannerUrl:      string | null;
  status:         "PENDING" | "ACTIVE" | "CLOSED" | "CANCELLED";
  startTime:      string;
  endTime:        string;
  creatorId:      string;
  txHash:         string | null;
  allowDelegation: boolean;
  isRestricted:   boolean;
  totalVotes:     number;
  createdAt:      string;
  candidates:     Candidate[];
}

export interface VoteStatus {
  hasVoted:    boolean;
  onChainChoice: number | null;
  walletLinked: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data:    T;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data:    T[];
  pagination: {
    page:  number;
    limit: number;
    total: number;
    pages: number;
  };
}
