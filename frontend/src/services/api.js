const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const api = {
  getAthletes: async () => {
    const res = await fetch(`${API_BASE}/athletes`);
    return res.json();
  },
  
  getAthlete: async (id) => {
    const res = await fetch(`${API_BASE}/athletes/${id}`);
    return res.json();
  },

  createAthlete: async (data) => {
    const res = await fetch(`${API_BASE}/athletes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  getBaselineStatus: async (id) => {
    const res = await fetch(`${API_BASE}/athletes/${id}/baseline/status`);
    return res.json();
  },

  uploadBaselineAudio: async (id, file) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_BASE}/athletes/${id}/baseline/audio`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Upload failed");
    }
    return res.json();
  },

  uploadBaselineOcular: async (id, data) => {
    const res = await fetch(`${API_BASE}/athletes/${id}/baseline/ocular`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Upload failed");
    }
    return res.json();
  },

  runSidelineTest: async (id, audioFile, ocularData) => {
    const formData = new FormData();
    formData.append("audio_file", audioFile);
    formData.append("ocular_data_str", JSON.stringify(ocularData));
    
    const res = await fetch(`${API_BASE}/athletes/${id}/sideline-test`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Test failed");
    }
    return res.json();
  },

  getHistory: async (id) => {
    const res = await fetch(`${API_BASE}/athletes/${id}/history`);
    return res.json();
  },

  resetDemoData: async () => {
    const res = await fetch(`${API_BASE}/demo/reset`, { method: "POST" });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "Reset failed");
    }
    return res.json();
  },

  getInjuries: async (id) => {
    const res = await fetch(`${API_BASE}/athletes/${id}/injuries`);
    return res.json();
  },

  addInjury: async (id, data) => {
    const res = await fetch(`${API_BASE}/athletes/${id}/injuries`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "Failed to add injury record");
    }
    return res.json();
  },

  deleteInjury: async (athleteId, injuryId) => {
    const res = await fetch(`${API_BASE}/athletes/${athleteId}/injuries/${injuryId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "Failed to delete injury record");
    }
    return res.json();
  },

  exportHistoryCsv: async (id) => {
    const res = await fetch(`${API_BASE}/athletes/${id}/history.csv`);
    if (!res.ok) throw new Error("Export failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sidelinebox_history_${id}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
