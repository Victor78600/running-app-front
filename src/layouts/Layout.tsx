// Gabarit commun à toutes les pages : la barre de navigation en haut,
// puis la page demandée (affichée à la place de <Outlet />).
import { Outlet } from "react-router-dom";
import Navbar from "../components/navbar/Navbar";

function Layout() {
  return (
    <>
      <Navbar />
      <main>
        <Outlet />
      </main>
    </>
  );
}

export default Layout;
