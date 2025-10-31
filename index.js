const express=require("express");
const http=require('http');
const {Server}=require('socket.io');

const app=express();
const server=http.createServer(app);
const io=new Server(server)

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
        io.to(usertoId).emit("servermsg",msgobj.msg)
       }
    })
    client.on("register",(regobj)=>{
        user.set(regobj,client.id)
        io.emit("servermsg",`Welcome ${regobj} Registraion successfully`)
    })
})

server.listen(3000,()=>{
    console.log("server start successfully on 3000 port.");
})
