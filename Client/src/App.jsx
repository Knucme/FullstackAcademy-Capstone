import "./App.css";
import Navbar from "./components/Navbar";
import Maincontent from "./components/Maincontent";
import Footer from "./components/Footer";

function App() {
  return (
    <div className="app">
      <Navbar />
      <main className="main">
        <Maincontent />
      </main>
      <Footer />
    </div>
  );
}

export default App;
