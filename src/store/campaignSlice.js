/**
 * campaignSlice.js
 *
 * Campaign Management — CSV Upload + Approved Template Broadcast via Meta API
 *
 * Backend endpoints consumed:
 *   GET  /api/templates/?status=APPROVED     → fetch only approved templates
 *   POST /api/campaigns/                     → create & launch campaign
 *   GET  /api/campaigns/                     → list past campaigns
 *   GET  /api/campaigns/<id>/                → get campaign detail / status
 */

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const getToken = (getState) => {
  const { auth } = getState();
  return auth.accessToken || localStorage.getItem("accessToken");
};

// ── Thunk: fetch APPROVED templates only ─────────────────────────────────────
export const fetchApprovedTemplates = createAsyncThunk(
  "campaign/fetchApprovedTemplates",
  async (_, { getState, rejectWithValue }) => {
    const token = getToken(getState);
    if (!token) return rejectWithValue("No auth token");

    try {
      const resp = await fetch(`${API_BASE_URL}/api/templates/?status=APPROVED&page_size=100`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to fetch templates");
      return data.results ?? [];
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// ── Thunk: send campaign ──────────────────────────────────────────────────────
export const sendCampaign = createAsyncThunk(
  "campaign/send",
  async (payload, { getState, rejectWithValue }) => {
    const token = getToken(getState);
    if (!token) return rejectWithValue("No auth token");

    try {
      const isFormData = payload instanceof FormData;
      const headers = {
        Authorization: `Bearer ${token}`,
      };

      if (!isFormData) {
        headers["Content-Type"] = "application/json";
      }

      const resp = await fetch(`${API_BASE_URL}/api/campaigns/`, {
        method: "POST",
        headers,
        body: isFormData ? payload : JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || data.detail || "Failed to send campaign");
      return data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// ── Thunk: fetch past campaigns ───────────────────────────────────────────────
export const fetchCampaigns = createAsyncThunk(
  "campaign/fetchAll",
  async (params = {}, { getState, rejectWithValue }) => {
    const token = getToken(getState);
    if (!token) return rejectWithValue("No auth token");

    try {
      const queryParams = new URLSearchParams();
      if (params.page) queryParams.set("page", params.page);
      if (params.pageSize || params.page_size) {
        queryParams.set("page_size", params.pageSize || params.page_size);
      }
      if (params.search) queryParams.set("search", params.search);

      const qs = queryParams.toString();
      const url = `${API_BASE_URL}/api/campaigns/${qs ? `?${qs}` : ""}`;

      const resp = await fetch(url, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Failed to fetch campaigns");
      return data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// ── Slice ─────────────────────────────────────────────────────────────────────
const campaignSlice = createSlice({
  name: "campaign",
  initialState: {
    approvedTemplates: [],
    campaigns: [],
    campaignPagination: {
      count: 0,
      totalPages: 1,
      currentPage: 1,
      pageSize: 10,
      hasNext: false,
      hasPrevious: false,
    },
    campaignStatsMap: {},
    isFetchingTemplates: false,
    isSending: false,
    isFetchingCampaigns: false,
    sendSuccess: null,
    sendError: null,
    fetchError: null,
  },
  reducers: {
    clearSendResult(state) {
      state.sendSuccess = null;
      state.sendError = null;
    },
    setCampaignStats(state, action) {
      const { id, stats } = action.payload;
      state.campaignStatsMap[id] = stats;
    },
    clearCampaignStats(state) {
      state.campaignStatsMap = {};
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApprovedTemplates.pending, (state) => {
        state.isFetchingTemplates = true;
        state.fetchError = null;
      })
      .addCase(fetchApprovedTemplates.fulfilled, (state, action) => {
        state.isFetchingTemplates = false;
        state.approvedTemplates = action.payload;
      })
      .addCase(fetchApprovedTemplates.rejected, (state, action) => {
        state.isFetchingTemplates = false;
        state.fetchError = action.payload;
      });

    builder
      .addCase(sendCampaign.pending, (state) => {
        state.isSending = true;
        state.sendError = null;
        state.sendSuccess = null;
      })
      .addCase(sendCampaign.fulfilled, (state, action) => {
        state.isSending = false;
        state.sendSuccess = action.payload;
        if (action.payload?.id) {
          state.campaigns.unshift(action.payload);
        }
      })
      .addCase(sendCampaign.rejected, (state, action) => {
        state.isSending = false;
        state.sendError = action.payload;
      });

    builder
      .addCase(fetchCampaigns.pending, (state) => {
        state.isFetchingCampaigns = true;
      })
      .addCase(fetchCampaigns.fulfilled, (state, action) => {
        state.isFetchingCampaigns = false;
        const payload = action.payload;
        if (Array.isArray(payload)) {
          state.campaigns = payload;
          state.campaignPagination = {
            count: payload.length,
            totalPages: 1,
            currentPage: 1,
            pageSize: payload.length || 10,
            hasNext: false,
            hasPrevious: false,
          };
        } else if (payload && Array.isArray(payload.results)) {
          state.campaigns = payload.results;
          state.campaignPagination = {
            count: payload.count ?? payload.results.length,
            totalPages: payload.total_pages ?? Math.ceil((payload.count || payload.results.length) / (payload.page_size || 10)),
            currentPage: payload.current_page ?? 1,
            pageSize: payload.page_size ?? 10,
            hasNext: Boolean(payload.has_next),
            hasPrevious: Boolean(payload.has_previous),
          };
        } else {
          state.campaigns = [];
        }
      })
      .addCase(fetchCampaigns.rejected, (state, action) => {
        state.isFetchingCampaigns = false;
        state.fetchError = action.payload;
      });
  },
});

export const { clearSendResult, setCampaignStats, clearCampaignStats } =
  campaignSlice.actions;
export default campaignSlice.reducer;
