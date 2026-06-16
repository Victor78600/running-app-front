import { useState, useEffect } from "react";
// import React, { useRef } from "react";
// import { useAuth } from "../context/AuthContext.jsx";
import { useParams } from "react-router-dom";
import myApi from "./../service/Service.ts";
import "./ProfilPage.css";
import { useNavigate } from "react-router-dom";
import { FaApplePay } from "react-icons/fa";

interface User {
  _id?: string;
  courseDate?: string;
  birthday?: string;
  distance?: string;
  targetTime?: string;
  availableDays?: string[];
  longRunDay?: string;
  sessionsPerWeek?: number;
  vmaDirect?: number;
  level?: number;
  firstname?: string;
  lastname?: string;
  [key: string]: any;
}

interface CalendarDay {
  date: string;
  dayName: string;
  isToday: boolean;
  isAvailable: boolean;
  isCourseDay: boolean;
  weekNumber: number;
}

function ProfilPage() {
  const [user, setUser] = useState<User | null>(null);
  // const [comments, setComments] = useState(null);
  const { id } = useParams();
  const navigate = useNavigate();
  const imEditor = user?._id === id;
  // const navigate = useNavigate();
  // const { user } = useAuth();

  //Fetch user informations
  async function fetchUser() {
    try {
      const response = await myApi.get<User>(`/users/${id}`);
      setUser(response.data);
      console.log(response.data);
    } catch (error) {
      console.log(error);
    }
  }
  useEffect(() => {
    fetchUser();
  }, [id]);

   if (!user) {
    return <p>Loading...</p>;
  }

  // proposer les jours de séances
  // function seanceDay{

  // }


  function calendar() {
    const today = new Date();
    const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
    const months = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Aoû", "Sep", "Oct", "Nov", "Déc"];

    // Trouver le lundi de la semaine en cours
    const currentDay = today.getDay();
    const daysUntilMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const mondayOfCurrentWeek = new Date(today);
    mondayOfCurrentWeek.setDate(today.getDate() + daysUntilMonday);

    const normalizedAvailableDays = (user!.availableDays ?? []).map((day) => day.toLowerCase());
    const courseDays = (user!.courseDays ?? []).map((day:string) => day.toLowerCase());
    const longRunDay = user!.longRunDay?.toLowerCase() ?? "";

    // Générer 21 jours (3 semaines complètes: lundi à dimanche x3)
    const calendarDays: CalendarDay[] = [];
    for (let i = 0; i < 21; i++) {
      const date = new Date(mondayOfCurrentWeek);
      date.setDate(mondayOfCurrentWeek.getDate() + i);
      const isToday = date.toDateString() === today.toDateString();
      const normalizedDayName = days[date.getDay()].toLowerCase();
      calendarDays.push({
        date: `${date.getDate()} ${months[date.getMonth()]}`,
        dayName: days[date.getDay()],
        isToday,
        isAvailable: normalizedAvailableDays.includes(normalizedDayName),
        isCourseDay: courseDays.includes(normalizedDayName),
        weekNumber: Math.floor(i / 7) + 1,
      });
    }

    const todayName = days[today.getDay()];
    const todayDate = `${today.getDate()} ${months[today.getMonth()]}`;
    let passedDays  = daysUntilMonday
    const firstWeek = calendarDays.slice(0, 7);
    const secondWeek = calendarDays.slice(7, 14);
    const thirdWeek = calendarDays.slice(14, 21);

    const renderWeek = (weekDays: CalendarDay[]) =>
      weekDays.map((day, index) => (
        passedDays = passedDays + 1,
        <div
          key={`${day.weekNumber}-${index}`}
          className={`calendarDay ${day.isToday ? "today" : ""} ${day.isAvailable ? "available" : ""} ${passedDays <= 0 ? "previous" : ""}`}
        >
          <p className="dayName">{day.dayName}</p>
          <p className="dayDate">{day.date}</p>
          {day.dayName.toLowerCase() === longRunDay ? <p className="long-run-day">Sortie longue</p> : day.isCourseDay && <p className="run-day">Jour de run</p>}
        </div>
      ));



    return (
      <>
        <div className="todayInfo">
          <h3 className="text-4xl text-white-500">Aujourd'hui: {todayName} {todayDate}</h3>
        </div>

        <div className="calendarWeeks firstWeek">{renderWeek(firstWeek)}</div>
        <div className="calendarWeeks secondWeek">{renderWeek(secondWeek)}</div>
        <div className="calendarWeeks thirdWeek">{renderWeek(thirdWeek)}</div>
      </>
    );
  }

  //Manage Edit profile button
  const handleEditPreferences = () => {
    navigate(`/${id}/edit`);
  };
  console.log(user)
  return (
    <>
      <h1>Page de chaque utilisateur </h1>
      <FaApplePay className="text-6xl"/>
      <p>Nom: {user.lastname} </p>
      <p>Prénom: {user.firstname} </p>
      <p>Date de naissance: {user.birthday} </p>
      <p>Date de la course: {user.courseDate} </p>
      {user.distance && <p>Objectif: {user.distance}K en {user.targetTime}h </p>}
      <p>Préférence des jours de course: {user.availableDays && user.availableDays.length ? user.availableDays.join(", ") : "—"} </p>
      <p>Jour pour le run long : {user.longRunDay}</p>
      <p>Nombre de sessions par semaine : {user.sessionsPerWeek}</p>
      <p>VMA : {user.vmaDirect}</p>
      <p>Niveau de course : {user.level}</p>   
      {imEditor && <button className="EditProfile" onClick={handleEditPreferences}>Modifier ses préférences</button>}
      <div className="calendarBox">
        {user.availableDays ? user.availableDays.map((day) => {
            return (
              <div className="dayName" >
                <p id="nameDay">
                  {day}
                </p>
              </div>
            );
          }) : ""
        }
      </div>
      <div className="calendar">
        {calendar()}
      </div>   
    </>
  );
}

export default ProfilPage;
