import axios from "axios";

export const JAIVIK_PHONE_NUMBER_ID = "1232951769906831";

const rawBase = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/";
const API_BASE_URL = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;

export const isJaivikUser = (phoneNumberId) => {
  const id = String(
    phoneNumberId || localStorage.getItem("phoneNumberId") || ""
  ).trim();
  return id === JAIVIK_PHONE_NUMBER_ID;
};

const getAuthHeaders = () => {
  const token =
    localStorage.getItem("phoneNumberId") || JAIVIK_PHONE_NUMBER_ID;
  return {
    Authorization: `Bearer ${token}`,
  };
};

/**
 * 1. Image / Template Upload & Config API
 * POST /avantika-template/
 */
export const uploadAvantikaTemplate = async (formData) => {
  const response = await axios.post(
    `${API_BASE_URL}avantika-template/`,
    formData,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * 2. CSV Upload API
 * POST /avantika-upload-csv/
 */
export const uploadAvantikaCsv = async (csvFile) => {
  const formData = new FormData();
  formData.append("csv_file", csvFile);
  const response = await axios.post(
    `${API_BASE_URL}avantika-upload-csv/`,
    formData,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * 3. Campaign Run API
 * POST /avantika-campaign/
 * Synchronous API: disable timeout for large CSVs (100+ contacts)
 */
export const runAvantikaCampaign = async (formData) => {
  const response = await axios.post(
    `${API_BASE_URL}avantika-campaign/`,
    formData,
    { headers: getAuthHeaders(), timeout: 0 }
  );
  return response.data;
};

/**
 * 4. Campaign History & Live Report API
 * GET /api/avantika/history/
 */
export const fetchAvantikaHistory = async (params = {}) => {
  const cleanParams = {};
  if (params.campaign_run_id) cleanParams.campaign_run_id = params.campaign_run_id;
  if (params.template_id) cleanParams.template_id = params.template_id;
  if (params.status) cleanParams.status = params.status;
  if (params.search) cleanParams.search = params.search;
  if (params.date_from) cleanParams.date_from = params.date_from;
  if (params.date_to) cleanParams.date_to = params.date_to;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;

  const response = await axios.get(`${API_BASE_URL}api/avantika/history/`, {
    headers: getAuthHeaders(),
    params: cleanParams,
  });
  return response.data;
};

/**
 * 5. Exact PIL Live Preview API
 * POST /avantika-preview/ -> returns JPEG Blob
 */
export const fetchAvantikaPreview = async (formData) => {
  const response = await axios.post(
    `${API_BASE_URL}avantika-preview/`,
    formData,
    {
      headers: getAuthHeaders(),
      responseType: "blob",
    }
  );
  return response.data;
};
