/**
 * campaignSlice.js
 *
 * Campaign Management — CSV Upload + Approved Template Broadcast via Meta API
 *
 * Backend endpoints consumed:
 *   GET   /api/templates/?status=APPROVED     → fetch only approved templates
 *   POST  /api/campaigns/                     → create & queue/schedule campaign (202 Accepted)
 *   GET   /api/campaigns/                     → list past campaigns
 *   GET   /api/campaigns/<id>/                → get campaign detail / live status
 *   PATCH /api/campaigns/<id>/                → stop / cancel / pause campaign
 */

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const getToken = (getState) => {
  const { auth } = getState();
  return auth.accessToken || localStorage.getItem("accessToken");
};

const extractErrorMessage = (data, fallback) => {
  if (!data) return fallback;
  if (data.error && data.detail) return `${data.error}: ${data.detail}`;
  return data.error || data.detail || fallback;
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
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(extractErrorMessage(data, "Failed to fetch templates"));
      return data.results ?? [];
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// ── Thunk: send campaign (202 Accepted) ──────────────────────────────────────
export const sendCampaign = createAsyncThunk(
  "campaign/send",
  async (payload, { getState, rejectWithValue }) => {
    const token = getToken(getState);
    if (!token) return rejectWithValue({ message: "No auth token", status: 401 });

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
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return rejectWithValue({
          message: extractErrorMessage(data, "Failed to launch campaign"),
          status: resp.status,
        });
      }
      return data;
    } catch (err) {
      return rejectWithValue({
        message: err.message || "Network error while launching campaign",
        status: 500,
      });
    }
  }
);

// ── Thunk: fetch single campaign status (for polling) ────────────────────────
export const fetchCampaignStatus = createAsyncThunk(
  "campaign/fetchStatus",
  async (campaignId, { getState, rejectWithValue }) => {
    const token = getToken(getState);
    if (!token) return rejectWithValue("No auth token");

    try {
      const resp = await fetch(`${API_BASE_URL}/api/campaigns/${campaignId}/`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(extractErrorMessage(data, "Failed to fetch campaign status"));
      return data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

// ── Thunk: stop / cancel campaign ────────────────────────────────────────────
export const stopCampaign = createAsyncThunk(
  "campaign/stop",
  async ({ id, status = "stopped" }, { getState, rejectWithValue }) => {
    const token = getToken(getState);
    if (!token) return rejectWithValue({ id, message: "No auth token", status: 401 });

    try {
      const resp = await fetch(`${API_BASE_URL}/api/campaigns/${id}/`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return rejectWithValue({
          id,
          message: extractErrorMessage(data, "Failed to stop campaign"),
          status: resp.status,
        });
      }
      return { id, status: data.status || status, data };
    } catch (err) {
      return rejectWithValue({
        id,
        message: err.message || "Network error while stopping campaign",
        status: 500,
      });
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
    stoppingCampaignIds: {},
    sendSuccess: null,
    sendError: null,
    sendErrorStatus: null,
    stopError: null,
    fetchError: null,
  },
  reducers: {
    clearSendResult(state) {
      state.sendSuccess = null;
      state.sendError = null;
      state.sendErrorStatus = null;
    },
    clearStopError(state) {
      state.stopError = null;
    },
    setCampaignStats(state, action) {
      const { id, stats } = action.payload;
      state.campaignStatsMap[id] = stats;
    },
    clearCampaignStats(state) {
      state.campaignStatsMap = {};
    },
    updateCampaignInList(state, action) {
      const updated = action.payload;
      if (!updated?.id) return;
      const idx = state.campaigns.findIndex((c) => c.id === updated.id);
      if (idx !== -1) {
        state.campaigns[idx] = { ...state.campaigns[idx], ...updated };
      }
      if (state.sendSuccess?.id === updated.id) {
        state.sendSuccess = { ...state.sendSuccess, ...updated };
      }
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
        state.sendErrorStatus = null;
        state.sendSuccess = null;
      })
      .addCase(sendCampaign.fulfilled, (state, action) => {
        state.isSending = false;
        state.sendSuccess = action.payload;
        if (action.payload?.id) {
          const existsIdx = state.campaigns.findIndex(
            (c) => c.id === action.payload.id
          );
          if (existsIdx !== -1) {
            state.campaigns[existsIdx] = {
              ...state.campaigns[existsIdx],
              ...action.payload,
            };
          } else {
            state.campaigns.unshift(action.payload);
          }
        }
      })
      .addCase(sendCampaign.rejected, (state, action) => {
        state.isSending = false;
        if (action.payload && typeof action.payload === "object") {
          state.sendError = action.payload.message || "Failed to launch campaign";
          state.sendErrorStatus = action.payload.status ?? null;
        } else {
          state.sendError = action.payload || "Failed to launch campaign";
          state.sendErrorStatus = null;
        }
      });

    builder
      .addCase(fetchCampaignStatus.fulfilled, (state, action) => {
        const updated = action.payload;
        if (!updated?.id) return;
        const idx = state.campaigns.findIndex((c) => c.id === updated.id);
        if (idx !== -1) {
          state.campaigns[idx] = { ...state.campaigns[idx], ...updated };
        }
        if (state.sendSuccess?.id === updated.id) {
          state.sendSuccess = { ...state.sendSuccess, ...updated };
        }
      });

    builder
      .addCase(stopCampaign.pending, (state, action) => {
        const id = action.meta.arg?.id;
        if (id) state.stoppingCampaignIds[id] = true;
        state.stopError = null;
      })
      .addCase(stopCampaign.fulfilled, (state, action) => {
        const { id, status, data } = action.payload;
        if (id) delete state.stoppingCampaignIds[id];
        const idx = state.campaigns.findIndex((c) => c.id === id);
        if (idx !== -1) {
          state.campaigns[idx] = {
            ...state.campaigns[idx],
            ...(data || {}),
            status,
          };
        }
        if (state.sendSuccess?.id === id) {
          state.sendSuccess = {
            ...state.sendSuccess,
            ...(data || {}),
            status,
          };
        }
      })
      .addCase(stopCampaign.rejected, (state, action) => {
        const id = action.meta.arg?.id;
        if (id) delete state.stoppingCampaignIds[id];
        state.stopError =
          action.payload?.message || "Failed to stop campaign";
      });

    builder
      .addCase(fetchCampaigns.pending, (state) => {
        state.isFetchingCampaigns = true;
      })
      .addCase(fetchCampaigns.fulfilled, (state, action) => {
        state.isFetchingCampaigns = false;
        const payload = action.payload;
        const existingMap = new Map(
          (state.campaigns || []).map((c) => [c.id, c])
        );
        const mergeExisting = (list) =>
          list.map((item) => {
            const prev = existingMap.get(item.id);
            if (prev && !item.scheduled_at && prev.scheduled_at) {
              return { ...item, scheduled_at: prev.scheduled_at };
            }
            return item;
          });

        if (Array.isArray(payload)) {
          state.campaigns = mergeExisting(payload);
          state.campaignPagination = {
            count: payload.length,
            totalPages: 1,
            currentPage: 1,
            pageSize: payload.length || 10,
            hasNext: false,
            hasPrevious: false,
          };
        } else if (payload && Array.isArray(payload.results)) {
          state.campaigns = mergeExisting(payload.results);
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

export const {
  clearSendResult,
  clearStopError,
  setCampaignStats,
  clearCampaignStats,
  updateCampaignInList,
} = campaignSlice.actions;
export default campaignSlice.reducer;
