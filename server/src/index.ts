import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import {
  Participant,
  Poll,
  Vote,
} from "./types";
const PORT = Number(process.env.PORT ?? 4000);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN ?? "";
const app = express();
const httpServer = createServer(app);
