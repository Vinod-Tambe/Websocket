const express=require("express");
const http=require('http');
const {Server}=require('socket.io');
const cors = require("cors");

const app=express();
const server=http.createServer(app);
const io=new Server(server)

app.use(cors({
  origin:  ['http://localhost:3000', 'https://websocket-648i.onrender.com'], // or add other allowed domains here
  credentials: true,
}));

app.use(express.static("public"))
app.get("/",(req,res)=>{
res.sendFile("index.html")
})
const user=new Map();
io.on('connection',(client)=>{
    client.on("clientmsg",(msgobj)=>{
       const usertoId=user.get(msgobj.cname);
       if(usertoId)
       {
        io.to(usertoId).emit("servermsg",{msg:msgobj.msg,cname:msgobj.rname})
       }
    })
    client.on("register",(regobj)=>{
        user.set(regobj,client.id)
        io.emit("rservermsg",`Welcome ${regobj} Registraion successfully`)
    })
})

server.listen(3000,()=>{
    console.log("server start successfully on 3000 port.");
})
