import axios, { AxiosInstance } from "axios";

export interface User {
  _id: string;
  firstname: string;
  lastname: string;
  username: string;
  birthday?: string;
  course?: string;
  level?: number;
  targetTime?: string;
  distance?: number;
  courseDate?: string;
  sessionsPerWeek?: number;
  availableDays?: string[];
  longRunDay?: string;
  vmaDirect?: number;
  demiCooperDistance?: number;
}

export interface UserInfos {
  firstname: string;
  lastname: string;
  username: string;
  password: string;
}

interface MyApi extends AxiosInstance {
  getUserInfos(): Promise<User | undefined>;
  signup(userInfos: UserInfos): Promise<unknown>;
}

const myApi = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
}) as MyApi;

myApi.getUserInfos = function () {
  return myApi
    .get<User>("/auth/verify")
    .then((response) => response.data)
    .catch((error) => {
      console.log(error);
      return undefined;
    });
};

myApi.signup = async function (userInfos: UserInfos) {
  const response = await myApi.post("/auth/signup", userInfos);
  return response.data;
};

myApi.interceptors.request.use((request) => {
  const token = localStorage.getItem("authToken");
  if (!token) return request;
  request.headers.Authorization = `Bearer ${token}`;
  return request;
});

export default myApi;
