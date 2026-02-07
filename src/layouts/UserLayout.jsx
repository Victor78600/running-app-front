import { useState, useEffect } from "react";
import myApi from "../service/Service.js";
import { Outlet, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function UserLayout() {
  return (
    <>
      <h1>Page d'acceuil de l'utilisateur</h1>
      <p>Les différents plannings et activités de l'utilisateur</p>
    </>
  );
}

export default UserLayout;
