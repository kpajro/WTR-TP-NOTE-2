export type Participant = {
  pseudo: string;
  room: string | null;
};

export type Poll = {
  id: number;
  room: string;
  question: string;
  choices: string[];
  open: boolean;
};

export type Vote = {
  pollId: Poll["id"];
  pseudo: Participant["pseudo"];
  choice: string;
};

export type Results = Record<string, number>;

export type PollState = {
  poll: Poll;
  results: Results;
};

export type RoomStats = Record<string, { present: number; voted: number }>;

export type AckResponse = { ok: true; poll?: Poll } | { ok: false; error: string };

export type Ack = (response: AckResponse) => void;

export type OpenPollPayload = {
  room: string;
  question: string;
  choices: string[];
};

export type VotePayload = {
  pollId: number;
  choice: string;
};

export interface ClientToServerEvents {
  "room:join":(room: string, ack: Ack) => void;
  vote:(payload: VotePayload, ack: Ack) => void;
  "poll:open":(payload: OpenPollPayload, ack: Ack) =>void;
  "poll:close":(room: string, ack: Ack) =>void;
}

export interface ServerToClientEvents {
  rooms:(rooms: string[]) => void;
  "room:members":(pseudos: string[]) => void;
  "poll:state":(state: PollState | null) => void;
  "admin:stats":(stats: RoomStats) => void;
}

export type InterServerEvents = Record<string, never>;

export type SocketData = {
  pseudo: string;
};
