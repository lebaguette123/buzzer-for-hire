import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io"

const app = express();
const server = createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

io.on("connection", (socket) => {
    console.log(`Connected: ${socket.id}`);
    socket.on("disconnect", () =>{
        console.log(`Disconnected: ${socket.id}`);
    });
    socket.on("app-ping", ()=>{
        console.log(`Ping received: ${socket.id}`);
        socket.emit("app-pong", "hello from the server");
    })
});

server.listen(3000, () => {
    console.log(`Server started on port 3000`);
});




