import { useEffect } from 'react'
import { socket } from "./socket"
import './App.css'

function App() {
  useEffect(()=>{
      const onConnect = ()=>{
          console.log("Connected:", socket.id);
      };
      const onDisconnect = () => {
          console.log("Disconnected");
      }
      const onAppPong = (message: string) =>{
          console.log(message);
      }
      socket.on("connect", onConnect)
      socket.on("disconnect", onDisconnect)
      socket.on("app-pong", onAppPong);

      if (socket.connected){
          onConnect();
      }

    return ()=>{
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("app-pong", onAppPong);
    };
  }, []);

  return (
      <div className="App">
        <h1>Buzzer App</h1>
        <button
        type="button" onClick={() => socket.emit("app-ping")}>
          Send Ping
        </button>
      </div>
  );
}

export default App
