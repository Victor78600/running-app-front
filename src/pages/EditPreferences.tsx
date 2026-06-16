import { useRef, FormEvent } from "react";
// import { useAuth } from "../context/AuthContext.jsx";
import myApi from "./../service/Service.ts";
import { useNavigate, useParams, Navigate } from "react-router-dom";
import { useAuth } from "./../context/AuthContext";

function EditPreferences() {
    const { user, setUser } = useAuth();
    const courseInput = useRef<HTMLInputElement>(null)
    const distanceInput = useRef<HTMLInputElement>(null)
    const levelInput = useRef<HTMLInputElement>(null)
    const targetTimeInput = useRef<HTMLInputElement>(null)
    const courseDateInput = useRef<HTMLInputElement>(null)
    const sessionsPerWeekInput = useRef<HTMLInputElement>(null)
    const availableDaysInput = useRef<HTMLInputElement>(null)
    const longRunDayInput = useRef<HTMLInputElement>(null)
    const vmaDirectInput = useRef<HTMLInputElement>(null)
    const demiCooperDistanceInput = useRef<HTMLInputElement>(null)

    const { id } = useParams();
    const navigate = useNavigate();

    if (!user) {
      return <Navigate to="/" replace />;
    }
    const isMe = id === user?._id;
    //Update user button with picture
    async function handleUpdateProfile(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      const course = courseInput.current?.value || "";
      const distance = distanceInput.current?.value || "";
      const level = levelInput.current?.value || "";
      const targetTime = targetTimeInput.current?.value || "";
      const courseDate = courseDateInput.current?.value || "";
      const sessionsPerWeek = sessionsPerWeekInput.current?.value || "";
      const availableDays = availableDaysInput.current?.value || "";
      const longRunDay = longRunDayInput.current?.value || "";
      const vmaDirect = vmaDirectInput.current?.value || "";
      const demiCooperDistance = demiCooperDistanceInput.current?.value || "";

      try {
        if (!user?._id) {
          throw new Error("User ID is  to update profile.");
        }

        await myApi.put(`/users/${user._id}`, {
          course,
          distance: distance ? Number(distance) : undefined,
          level: level ? Number(level) : undefined,
          targetTime,
          courseDate,
          sessionsPerWeek: sessionsPerWeek ? Number(sessionsPerWeek) : undefined,
          availableDays: availableDays ? availableDays.split(",").map((day) => day.trim()).filter(Boolean) : undefined,
          longRunDay,
          vmaDirect: vmaDirect ? Number(vmaDirect) : undefined,
          demiCooperDistance: demiCooperDistance ? Number(demiCooperDistance) : undefined,
        });
        navigate(`/${user?._id}`);
      } catch (error) {
        console.log(error);
      }
    }
  
    //delete user button
    const handleDelete = async () => {
      try {
        if (!user?._id) {
          throw new Error("User ID is  to delete profile.");
        }
        await myApi.delete(`/users/${user._id}`);
        setUser(null);
        localStorage.removeItem("authToken");
        navigate("/");
      } catch (error) {
        console.log(error);
      }
    };

    return (
      <div>
        <h1>Edit preferences</h1>
        {isMe && (
          <div className="FormPages">
            <h2>Update your profile</h2>
            <form className="Form" onSubmit={handleUpdateProfile}>
              <div className="FormElement">
                <label htmlFor="course">Course</label>
                <br />
                <input
                  type="text"
                  id="course"
                  defaultValue={user?.course}
                  ref={courseInput}
                  name="course"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="distance">Distance</label>
                <br />
                <input
                  type="number"
                  id="distance"
                  defaultValue={user?.distance}
                  ref={distanceInput}
                  name="distance"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="level">Level</label>
                <br />
                <input
                  type="text"
                  id="level"
                  defaultValue={user?.level}
                  ref={levelInput}
                  name="level"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="targetTime">TargetTime</label>
                <br />
                <input
                  type="time"
                  id="targetTime"
                  defaultValue={user?.targetTime}
                  ref={targetTimeInput}
                  name="targetTime"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="courseDate">CourseDate</label>
                <br />
                <input
                  type="date"
                  id="courseDate"
                  defaultValue={user?.courseDate}
                  ref={courseDateInput}
                  name="courseDate"
                ></input>
              </div>
               <div className="FormElement">
                <label htmlFor="sessionsPerWeek">SessionsPerWeek</label>
                <br />
                <input
                  type="text"
                  id="sessionsPerWeek"
                  defaultValue={user?.sessionsPerWeek}
                  ref={sessionsPerWeekInput}
                  name="sessionsPerWeek"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="availableDays">AvailableDays</label>
                <br />
                <input
                  type="text"
                  id="availableDays"
                  defaultValue={user?.availableDays?.join(", ")}
                  ref={availableDaysInput}
                  name="availableDays"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="longRunDay">LongRunDay</label>
                <br />
                <input
                  type="text"
                  id="longRunDay"
                  defaultValue={user?.longRunDay}
                  ref={longRunDayInput}
                  name="longRunDay"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="vmaDirect">VmaDirect</label>
                <br />
                <input
                  type="text"
                  id="vmaDirect"
                  defaultValue={user?.vmaDirect}
                  ref={vmaDirectInput}
                  name="vmaDirect"
                ></input>
              </div>
              <div className="FormElement">
                <label htmlFor="demiCooperDistance">DemiCooperDistance</label>
                <br />
                <input
                  type="text"
                  id="demiCooperDistance"
                  defaultValue={user?.demiCooperDistance}
                  ref={demiCooperDistanceInput}
                  name="demiCooperDistance"
                ></input>
              </div>
              <div className="FormElement">
                <button type="submit">Edit Profile</button>
              </div>
              <div className="FormElement">
                <button type="button" onClick={handleDelete}>
                  Delete Profile
                </button>
              </div>
            </form>
            <button
              id="BackButton"
              onClick={() => {
                navigate(-1);
              }}
            >
              Back
            </button>
          </div>
          )}
      </div>
    );
}

export default EditPreferences;
