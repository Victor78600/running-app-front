import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { Link, useParams } from "react-router-dom";
import myApi from "./../service/service.js";
// import Avatar from "../components/Avatar/Avatar.jsx";
import { useNavigate } from "react-router-dom";

function ProfilPage() {
  return (
    <>
      <h1>Page de chaque utilisateur</h1>
      <p>Page d'info de l'utilisateur</p>
    </>
  );
}

export default ProfilPage;
