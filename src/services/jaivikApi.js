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
 * POST /jaivik-template/
 */
export const uploadJaivikTemplate = async (formData) => {
  const response = await axios.post(
    `${API_BASE_URL}jaivik-template/`,
    formData,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * Clean & normalize CSV file before uploading
 * Ensures `phone,name,address` 3-column format, strips BOM, and normalizes phone digits.
 */
export async function cleanJaivikCsvFile(file) {
  const rawText = (await file.text()).replace(/^\uFEFF/, ""); // Strip UTF-8 BOM
  const lines = rawText.split(/\r?\n/).filter((line) => line.trim() !== "");
  if (!lines.length) return file;

  const escapeCsv = (val = "") => {
    const s = String(val).trim();
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  // Simple CSV row splitter supporting quoted values
  const parseRow = (line) =>
    (line.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || [])
      .map((cell) =>
        cell.replace(/,$/, "").trim().replace(/^"|"$/g, "").replace(/""/g, '"')
      )
      .filter((_, idx, arr) => !(idx === arr.length - 1 && arr[idx] === ""));

  const firstCols = parseRow(lines[0]);
  const hasHeader = /[a-zA-Z]/.test(firstCols[0] || "");
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const cleanedRows = ["phone,name,address"];
  for (const line of dataLines) {
    const cols = parseRow(line);
    const phone = (cols[0] || "").replace(/\D/g, ""); // Remove +, spaces, dashes
    if (!phone) continue;
    const name = cols[1] || "";
    const address = cols[2] || "";
    cleanedRows.push(
      `${escapeCsv(phone)},${escapeCsv(name)},${escapeCsv(address)}`
    );
  }

  return new File(
    [cleanedRows.join("\n")],
    file.name.endsWith(".csv") ? file.name : "contacts.csv",
    { type: "text/csv" }
  );
}

/**
 * 2. Legacy Single-List CSV Upload API
 * POST /jaivik-upload-csv/
 */
export const uploadJaivikCsv = async (csvFile) => {
  const cleanedFile = await cleanJaivikCsvFile(csvFile);
  const formData = new FormData();
  formData.append("csv_file", cleanedFile);
  const response = await axios.post(
    `${API_BASE_URL}jaivik-upload-csv/`,
    formData,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * 3. Campaign Run API
 * POST /jaivik-campaign/
 * Returns 202 Accepted immediately with:
 * { success: true, campaign_run_id, queued_count, batches_queued, status: "queued" }
 */
export const runJaivikCampaign = async (formData) => {
  const response = await axios.post(
    `${API_BASE_URL}jaivik-campaign/`,
    formData,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * 4. Campaign History & Live Report API
 * GET /api/jaivik/history/
 */
export const fetchJaivikHistory = async (params = {}) => {
  const cleanParams = {};
  if (params.campaign_run_id) cleanParams.campaign_run_id = params.campaign_run_id;
  if (params.template_id) cleanParams.template_id = params.template_id;
  if (params.status) cleanParams.status = params.status;
  if (params.search) cleanParams.search = params.search;
  if (params.date_from) cleanParams.date_from = params.date_from;
  if (params.date_to) cleanParams.date_to = params.date_to;
  if (params.page) cleanParams.page = params.page;
  if (params.page_size) cleanParams.page_size = params.page_size;

  const response = await axios.get(`${API_BASE_URL}api/jaivik/history/`, {
    headers: getAuthHeaders(),
    params: cleanParams,
  });
  return response.data;
};

/**
 * 5. Exact PIL Live Preview API
 * POST /jaivik-preview/ -> returns PNG/JPEG Blob
 */
export const fetchJaivikPreview = async (formData) => {
  const response = await axios.post(
    `${API_BASE_URL}jaivik-preview/`,
    formData,
    {
      headers: getAuthHeaders(),
      responseType: "blob",
    }
  );
  return response.data;
};

// ── Multiple CSV Contact Lists APIs ──────────────────────────────────────────

/**
 * A. Fetch all saved CSV contact lists (for dropdown)
 * GET /api/jaivik/lists/
 */
export const fetchContactLists = async () => {
  const response = await axios.get(`${API_BASE_URL}api/jaivik/lists/`, {
    headers: getAuthHeaders(),
  });
  return response.data;
};

/**
 * B. Upload a new CSV contact list
 * POST /api/jaivik/lists/upload/
 */
export const uploadContactList = async (csvFile, name = "") => {
  const cleanedFile = await cleanJaivikCsvFile(csvFile);
  const formData = new FormData();
  formData.append("csv_file", cleanedFile);
  if (name && name.trim()) formData.append("name", name.trim());
  const response = await axios.post(
    `${API_BASE_URL}api/jaivik/lists/upload/`,
    formData,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * C. Fetch a single contact list & all its contacts
 * GET /api/jaivik/lists/<id>/
 */
export const fetchContactListDetail = async (listId) => {
  const response = await axios.get(
    `${API_BASE_URL}api/jaivik/lists/${listId}/`,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * D. Rename existing list OR replace its CSV
 * POST /api/jaivik/lists/<id>/
 */
export const updateContactList = async (listId, { name, csvFile } = {}) => {
  if (csvFile) {
    const cleanedFile = await cleanJaivikCsvFile(csvFile);
    const formData = new FormData();
    formData.append("csv_file", cleanedFile);
    if (name && name.trim()) formData.append("name", name.trim());
    const response = await axios.post(
      `${API_BASE_URL}api/jaivik/lists/${listId}/`,
      formData,
      { headers: getAuthHeaders() }
    );
    return response.data;
  }
  const response = await axios.post(
    `${API_BASE_URL}api/jaivik/lists/${listId}/`,
    { name: (name || "").trim() },
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * E. Delete an entire contact list
 * DELETE /api/jaivik/lists/<id>/
 */
export const deleteContactList = async (listId) => {
  const response = await axios.delete(
    `${API_BASE_URL}api/jaivik/lists/${listId}/`,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * F. Append new numbers or CSV to an existing list
 * POST /api/jaivik/lists/<id>/contacts/
 */
export const appendContactsToList = async (listId, { contacts, phones, csvFile } = {}) => {
  if (csvFile) {
    const cleanedFile = await cleanJaivikCsvFile(csvFile);
    const formData = new FormData();
    formData.append("csv_file", cleanedFile);
    const response = await axios.post(
      `${API_BASE_URL}api/jaivik/lists/${listId}/contacts/`,
      formData,
      { headers: getAuthHeaders() }
    );
    return response.data;
  }
  const payload = contacts ? { contacts } : { phones: phones || [] };
  const response = await axios.post(
    `${API_BASE_URL}api/jaivik/lists/${listId}/contacts/`,
    payload,
    { headers: getAuthHeaders() }
  );
  return response.data;
};

/**
 * G. Delete a single contact from a list
 * DELETE /api/jaivik/lists/<id>/contacts/<contact_id>/
 */
export const deleteContactFromList = async (listId, contactId) => {
  const response = await axios.delete(
    `${API_BASE_URL}api/jaivik/lists/${listId}/contacts/${contactId}/`,
    { headers: getAuthHeaders() }
  );
  return response.data;
};
