import axios from "axios";

const axiosInstance = axios.create({
  baseURL: "",
  maxRedirects: 5,
  timeout: 180000,
});

export { axiosInstance };
