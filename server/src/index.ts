import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import {
  Ack,
  ClientToServerEvents,
  InterServerEvents,
  Participant,
  Poll,
  PollState,
  Results,
  RoomStats,
  ServerToClientEvents,
  SocketData,
  Vote,
} from "./types";

const PORT = Number(process.env.PORT ?? 4000);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";
const ROOMS = ["Salle A", "Salle B", "Salle C"];

const app = express();

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
  cors: { origin: "*" },
});
const admin = io.of("/admin");

const participants = new Map<string, Participant>();
const polls: Poll[] = [];
const votes: Vote[] = [];
let nextPollId = 1;

function openPollOf(room: string): Poll | undefined {
  return polls.find((p) => p.room === room && p.open);
}

function lastPollOf(room: string): Poll | undefined {
  return [...polls].reverse().find((p) => p.room === room);
}

function resultsOf(poll: Poll): Results {
  const results: Results = {};
  for (const choice of poll.choices) results[choice] = 0;
  for (const vote of votes) if (vote.pollId === poll.id) results[vote.choice]++;
  return results;
}

function stateOf(poll: Poll): PollState {
  return { poll, results: resultsOf(poll) };
}

function membersOf(room: string): string[] {
  return [...participants.values()].filter((p) => p.room === room).map((p) => p.pseudo);
}

function stats(): RoomStats {
  const result: RoomStats = {};
  for (const room of ROOMS) {
    const poll = openPollOf(room);
    result[room] = {
      present: membersOf(room).length,
      voted: poll ? votes.filter((v) => v.pollId === poll.id).length : 0,
    };
  }
  return result;
}

function pushStats(): void {
  admin.emit("admin:stats", stats());
}

function broadcastPoll(poll: Poll): void {
  const state = stateOf(poll);
  io.to(poll.room).emit("poll:state", state);
  admin.emit("poll:state", state);
}

function refuse(ack: Ack, error: string): void {
  ack({ ok: false, error });
}

io.use((socket, next) => {
  const raw: unknown = socket.handshake.auth.pseudo;
  const pseudo = typeof raw === "string" ? raw.trim() : "";
  if (!pseudo) {
    return next(new Error("Pseudo absent ou vide"));
  }

  if (participants.has(pseudo)) {
    return next(new Error("Pseudo déjà utilisé par un participant connecté"));
  }

  socket.data.pseudo = pseudo;
  next();
});

io.on("connection", (socket) => {
  const me: Participant = { pseudo: socket.data.pseudo, room: null };
  participants.set(me.pseudo, me);

  socket.emit("rooms", ROOMS);
  pushStats();

  socket.on("room:join", (room, ack) => {
    if (!ROOMS.includes(room)) {
      return refuse(ack, "Salle inconnue");
    }
    const previous = me.room;

    if (previous === room) {
      return ack({ ok: true });
    }

    if (previous) {
      socket.leave(previous);
    }
    me.room = room;
    socket.join(room);

    if (previous) {
      io.to(previous).emit("room:members", membersOf(previous));
    }
    io.to(room).emit("room:members", membersOf(room));
    ack({ ok: true });
    const poll = lastPollOf(room);
    socket.emit("poll:state", poll ? stateOf(poll) : null);
    pushStats();
  });

  socket.on("vote", ({ pollId, choice }, ack) => {
    const poll = polls.find((p) => p.id === pollId);
    if (!poll) {
      return refuse(ack, "Sondage inconnu");
    }

    if (!poll.open) {
      return refuse(ack, "Sondage clos");
    }

    if (me.room !== poll.room) {
      return refuse(ack, "Vous n'êtes pas dans la salle de ce sondage");
    }

    if (!poll.choices.includes(choice)) {
      return refuse(ack, "Choix inconnu");
    }

    if (votes.some((v) => v.pollId === poll.id && v.pseudo === me.pseudo)) {
      return refuse(ack, "Vous avez déjà voté");
    }
    votes.push({ pollId: poll.id, pseudo: me.pseudo, choice });

    ack({ ok: true });
    broadcastPoll(poll);
    pushStats();
  });

  socket.on("disconnect", () => {
    participants.delete(me.pseudo);
    if (me.room) {
      io.to(me.room).emit("room:members", membersOf(me.room));
    }

    pushStats();
  });
});

admin.use((socket, next) => {
  const raw: unknown = socket.handshake.auth.token;
  if (!ADMIN_TOKEN || raw !== ADMIN_TOKEN) {
    return next(new Error("Token animateur invalide"));
  }
  next();
});

admin.on("connection", (socket) => {
  socket.emit("rooms", ROOMS);
  socket.emit("admin:stats", stats());
  for (const room of ROOMS) {
    const poll = lastPollOf(room);
    if (poll) socket.emit("poll:state", stateOf(poll));
  }

  socket.on("poll:open", ({ room, question, choices }, ack) => {
    if (!ROOMS.includes(room)) {
      return refuse(ack, "Salle inconnue");
    }
    const text = typeof question === "string" ? question.trim() : "";
    if (!text) {
      return refuse(ack, "La question est vide");
    }

    const cleaned = Array.isArray(choices) ? choices.map((c) => String(c).trim()).filter((c) => c) : [];
    if (cleaned.length < 2 || cleaned.length > 4) {
      return refuse(ack, "Il faut entre 2 et 4 choix");
    }

    if (new Set(cleaned).size !== cleaned.length) {
      return refuse(ack, "Les choix doivent être différents");
    }

    if (openPollOf(room)) {
      return refuse(ack, "Un sondage est déjà ouvert dans cette salle");
    }

    const poll: Poll = { id: nextPollId++, room, question: text, choices: cleaned, open: true };
    polls.push(poll);
    ack({ ok: true, poll });
    broadcastPoll(poll);
    pushStats();
  });

  socket.on("poll:close", (room, ack) => {
    const poll = openPollOf(room);
    if (!poll) {
      return refuse(ack, "Aucun sondage ouvert dans cette salle");
    }
    poll.open = false;
    ack({ ok: true, poll });
    broadcastPoll(poll);
    pushStats();
  });
});

httpServer.listen(PORT, () => {
  console.log(`Serveur socket.io sur le port ${PORT}`);
});
