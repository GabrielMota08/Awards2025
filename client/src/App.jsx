import { Outlet } from 'react-router-dom'
import './App.css'
import Navbar from './components/navbar'
import { useContext, useEffect } from 'react';
import AppContext from './context/AppContext';
import bgPurple from "./assets/Frame_16.png";
import bgBlue from "./assets/Frame_4.png";

const themeBackgrounds = {
  Green: "#173d1a", Pink: "#4a1027", LightBlue: "#12394a", LightGreen: "#2b3f17",
  Orange: "#4a260d", Red: "#451614",
};


function App() {
  const { menuOpen, themeBg } = useContext(AppContext);

  useEffect(() => {
    const backgrounds = {
      Purple: bgPurple,
      Blue: bgBlue,
    };

    const selectedBg = backgrounds[themeBg] || backgrounds.Purple;
    document.body.style.backgroundColor = themeBackgrounds[themeBg] || "#080808";
    document.body.style.backgroundImage = themeBackgrounds[themeBg] ? "none" : `url(${selectedBg})`;
    document.body.style.backgroundRepeat = "no-repeat";
    document.body.style.backgroundPosition = "center top";
    document.body.style.backgroundSize = "100% auto";

  }, [themeBg]);

  return (
    <div className="App">
      <Navbar/>
      <div className="outlet-container">
        <h2 id="outlet" className={!menuOpen && "menuOpenOutlet"}>
          <Outlet/>
        </h2>
      </div>
    </div>
  )
}

export default App;
