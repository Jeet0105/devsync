import { Socket } from "socket.io-client";

const socket = new Socket("http://localhost:5000");

export default socket;