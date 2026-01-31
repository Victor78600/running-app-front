import { Link, NavLink } from "react-router-dom";
import "./Navbar.css";
// import { useAuth } from "./../../context/AuthContext";
import { useNavigate } from "react-router-dom";
// import Avatar from "../Avatar/Avatar";

function Navbar() {
//   const { isLoggedIn, authenticateUser, user } = useAuth();
  const navigate = useNavigate();

  //Change the title if the user is connected or not
  const title = "Site de Victor";

  //Button Home
  const handleHomeButton = () => {
    navigate("/");
  };

const handleLoginButton = () => {
    navigate("/signup");
  };

  return (
    <div className="Navbar">
      <nav>
        <ul>
          <li>
            <button
              id="homeButton"
              className="NavButton"
              onClick={handleHomeButton}
            >
                Home
            </button>
          </li>
        </ul>
      </nav>
      <Link to="/">
        <p className="title">{title}</p>
      </Link>
      <nav>
        <ul>
            <li>
                <button
                    id="signupButton"
                    className="NavButton"
                    onClick={handleLoginButton}
                >
                    Signup
                </button>
            </li>
        </ul>
      </nav>
    </div>
  );
}

export default Navbar;