import axios from "axios";
import { getAppCheckHeaders } from "src/config/firebase";

const timeout = 10000;

const getConfig = async (token, params) => {
  return {
    timeout: timeout,
    params,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(await getAppCheckHeaders()),
    },
  };
};

export const axiosGet = async (url, token, params) => {
  return (await axios.get(url, await getConfig(token, params))).data;
};

export const axiosPost = async (url, model, token, params) => {
  return await axios.post(url, model, await getConfig(token, params));
};

export const axiosPut = async (url, model, token) => {
  return await axios.put(url, model, await getConfig(token));
};

export const axiosDelete = async (url, params, token) => {
  return await axios.delete(url, await getConfig(token, params));
};
