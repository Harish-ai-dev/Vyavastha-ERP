"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/api/client";

export interface TextVariations {
  original: string;
  simple: string;
  professional: string;
  enhanced: string;
  model_used?: string;
  ai_offline?: boolean;
}

export interface OllamaModelInfo {
  name: string;
  model: string;
  size_bytes: number;
  size_formatted: string;
  parameter_size: string;
  quantization: string;
  family: string;
  is_smallest: boolean;
}

export function useAiAssist() {
  const [isAiEnabled, setIsAiEnabled] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<string>("auto");
  const [activeModel, setActiveModel] = useState<string>("qwen2.5:0.5b");
  const [activeModelSize, setActiveModelSize] = useState<string>("350 MB");
  const [smallestModel, setSmallestModel] = useState<string>("qwen2.5:0.5b");
  const [modelsList, setModelsList] = useState<OllamaModelInfo[]>([]);
  const [displayStatus, setDisplayStatus] = useState<string>("AI+ : Checking...");

  // Load persisted settings & sync live across components (Settings -> TopBar/Copilot)
  useEffect(() => {
    const syncFromStorage = () => {
      if (typeof window === "undefined") return;
      const stored = localStorage.getItem("vyavastha_ai_enabled");
      if (stored !== null) {
        const enabledVal = stored === "true";
        setIsAiEnabled(enabledVal);
        setDisplayStatus(enabledVal ? (isOnline ? "AI+ : Online" : "AI+ : Offline") : "AI+ : Disabled");
      }
      const storedModel = localStorage.getItem("vyavastha_ai_model");
      if (storedModel) {
        setSelectedModel(storedModel);
        if (storedModel === "auto") {
          setActiveModel(smallestModel);
        } else {
          setActiveModel(storedModel);
          const match = modelsList.find((m) => m.name === storedModel);
          if (match) setActiveModelSize(match.size_formatted);
        }
      }
    };

    syncFromStorage();
    window.addEventListener("vyavastha-ai-changed", syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener("vyavastha-ai-changed", syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, [isOnline, smallestModel, modelsList]);

  // Check backend status & query installed models
  const checkStatus = useCallback(async () => {
    try {
      const res = await api.getAiStatus();
      const isAvailable = Boolean(res?.available);
      setIsOnline(isAvailable);

      if (res?.models && Array.isArray(res.models)) {
        setModelsList(res.models);
      }

      if (res?.smallest_model) {
        setSmallestModel(res.smallest_model);
      }

      // Determine active model based on preference vs smallest
      const currentChoice = localStorage.getItem("vyavastha_ai_model") || "auto";
      if (currentChoice !== "auto" && res?.models?.some((m: OllamaModelInfo) => m.name === currentChoice)) {
        setActiveModel(currentChoice);
        const match = res.models.find((m: OllamaModelInfo) => m.name === currentChoice);
        if (match) setActiveModelSize(match.size_formatted);
      } else if (res?.smallest_model) {
        setActiveModel(res.smallest_model);
        setActiveModelSize(res.active_model_size || "Lowest Size");
      }

      // Format display status following "AI+ : <status>" convention
      if (!isAiEnabled) {
        setDisplayStatus("AI+ : Disabled");
      } else if (isAvailable) {
        setDisplayStatus(`AI+ : Online`);
      } else {
        setDisplayStatus("AI+ : Offline");
      }

      return isAvailable;
    } catch {
      setIsOnline(false);
      setDisplayStatus("AI+ : Offline");
      return false;
    }
  }, [isAiEnabled]);

  useEffect(() => {
    let active = true;
    api
      .getAiStatus()
      .then((res) => {
        if (!active) return;
        const isAvailable = Boolean(res?.available);
        setIsOnline(isAvailable);

        if (res?.models && Array.isArray(res.models)) {
          setModelsList(res.models);
        }

        if (res?.smallest_model) {
          setSmallestModel(res.smallest_model);
        }

        const currentChoice = localStorage.getItem("vyavastha_ai_model") || "auto";
        if (currentChoice !== "auto" && res?.models?.some((m: OllamaModelInfo) => m.name === currentChoice)) {
          setActiveModel(currentChoice);
          const match = res.models.find((m: OllamaModelInfo) => m.name === currentChoice);
          if (match) setActiveModelSize(match.size_formatted);
        } else if (res?.smallest_model) {
          setActiveModel(res.smallest_model);
          setActiveModelSize(res.active_model_size || "Lowest Size");
        }

        if (!isAiEnabled) {
          setDisplayStatus("AI+ : Disabled");
        } else if (isAvailable) {
          setDisplayStatus("AI+ : Online");
        } else {
          setDisplayStatus("AI+ : Offline");
        }
      })
      .catch(() => {
        if (!active) return;
        setIsOnline(false);
        setDisplayStatus("AI+ : Offline");
      });
    return () => {
      active = false;
    };
  }, [isAiEnabled]);

  const toggleAi = useCallback((val?: boolean) => {
    setIsAiEnabled((prev) => {
      const nextVal = typeof val === "boolean" ? val : !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("vyavastha_ai_enabled", String(nextVal));
        window.dispatchEvent(new Event("vyavastha-ai-changed"));
      }
      if (!nextVal) {
        setDisplayStatus("AI+ : Disabled");
      } else {
        setDisplayStatus(isOnline ? "AI+ : Online" : "AI+ : Offline");
      }
      return nextVal;
    });
  }, [isOnline]);

  const changeModel = useCallback((modelName: string) => {
    setSelectedModel(modelName);
    if (typeof window !== "undefined") {
      localStorage.setItem("vyavastha_ai_model", modelName);
      window.dispatchEvent(new Event("vyavastha-ai-changed"));
    }
    if (modelName === "auto") {
      setActiveModel(smallestModel);
    } else {
      setActiveModel(modelName);
      const match = modelsList.find((m) => m.name === modelName);
      if (match) setActiveModelSize(match.size_formatted);
    }
  }, [smallestModel, modelsList]);

  const getVariations = useCallback(
    async (text: string, fieldType: string = "item_name"): Promise<TextVariations> => {
      const trimmed = text.trim();
      if (!trimmed) {
        return { original: text, simple: text, professional: text, enhanced: text };
      }

      if (!isAiEnabled) {
        return { original: text, simple: trimmed, professional: trimmed, enhanced: trimmed, ai_offline: true };
      }

      setLoading(true);
      try {
        const targetModel = selectedModel === "auto" ? undefined : selectedModel;
        const res = await api.getAiVariations(trimmed, fieldType, targetModel);
        return res;
      } catch (err) {
        console.warn("nomo ai assist unreachable:", err);
        return {
          original: text,
          simple: trimmed.toUpperCase(),
          professional: trimmed,
          enhanced: trimmed,
          ai_offline: true,
        };
      } finally {
        setLoading(false);
      }
    },
    [isAiEnabled, selectedModel]
  );

  const generateSow = useCallback(
    async (itemsSummary: string, projectTitle: string = ""): Promise<string> => {
      if (!isAiEnabled) return "";
      setLoading(true);
      try {
        const targetModel = selectedModel === "auto" ? undefined : selectedModel;
        const res = await api.generateAiSow(itemsSummary, projectTitle, targetModel);
        return res.scope_of_work || "";
      } catch (err) {
        console.warn("nomo ai SOW generation failed:", err);
        return "";
      } finally {
        setLoading(false);
      }
    },
    [isAiEnabled, selectedModel]
  );

  return {
    isAiEnabled,
    isOnline,
    loading,
    displayStatus,
    activeModel,
    activeModelSize,
    selectedModel,
    smallestModel,
    modelsList,
    toggleAi,
    changeModel,
    checkStatus,
    getVariations,
    generateSow,
  };
}
