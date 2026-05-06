import { Routes, Route } from "react-router-dom";

import Home from "./UserComponent/Home";
import Login from "./UserComponent/Login";
import Register from "./UserComponent/Register";
import Createevent from "./UserComponent/Createevent";
import Profile from "./UserComponent/Profile";
import SingleEvent from "./UserComponent/SingleEvent";
import EventUpdate from "./UserComponent/EventUpdate";
import PasswordReset from "./UserComponent/PasswordReset";
import PageNotFound from "./PageNotFound";

function Maincontent() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/createevent" element={<Createevent />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/event/:id" element={<SingleEvent />} />
      <Route path="/event/update" element={<EventUpdate />} />
      <Route path="/passwordreset" element={<PasswordReset />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
}

export default Maincontent;
