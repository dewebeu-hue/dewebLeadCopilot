"use client";

import * as React from "react";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { createLocalAnalysisWithSettings, createLocalMessagesWithSettings } from "@/lib/local-ai";
import {
  applyLeadStatusTransition,
  buildCustomFollowUp,
  cancelFollowUp as cancelFollowUpRule,
  getNextOpenFollowUp,
  getPriorityForScore,
  rescheduleFollowUp as rescheduleFollowUpRule,
  resolveCompletedFollowUp
} from "@/lib/lead-rules";
import { defaultICPSettings, getRecommendedStatus, normalizeICPSettings } from "@/lib/sales";
import { seedActivities, seedAnalyses, seedFollowUps, seedLeads, seedMessages } from "@/lib/sample-data";
import type { Activity, FollowUp, GeneratedMessage, ICPSettings, Lead, LeadAnalysis, LeadPriority, LeadStatus } from "@/lib/types";

type LeadInput = Pick<Lead, "companyName"> &
  Partial<
    Pick<
      Lead,
      | "industry"
      | "city"
      | "website"
      | "facebookUrl"
      | "instagramUrl"
      | "linkedinUrl"
      | "publicEmail"
      | "publicPhone"
      | "source"
      | "sourceUrl"
      | "status"
      | "priority"
      | "estimatedValue"
      | "notes"
      | "doNotContact"
    >
  >;

type StoreSnapshot = {
  leads: Lead[];
  analyses: LeadAnalysis[];
  messages: GeneratedMessage[];
  activities: Activity[];
  followUps: FollowUp[];
  settings: ICPSettings;
};

type LeadDataContextValue = StoreSnapshot & {
  addLead: (input: LeadInput) => Promise<Lead>;
  updateLead: (id: string, patch: Partial<Lead>) => void;
  updateLeadStatus: (id: string, status: LeadStatus) => Promise<void>;
  analyzeLead: (id: string) => Promise<LeadAnalysis | null>;
  generateMessages: (id: string) => Promise<GeneratedMessage[]>;
  copyMessage: (id: string) => Promise<boolean>;
  markMessageSent: (id: string) => Promise<void>;
  copyAndMarkMessageSent: (id: string) => Promise<boolean>;
  markContacted: (id: string) => Promise<void>;
  markFollowUpDone: (id: string) => Promise<void>;
  createFollowUp: (leadId: string, dueAt: number, notes?: string) => Promise<void>;
  rescheduleFollowUp: (id: string, dueAt: number, notes?: string) => Promise<void>;
  cancelFollowUp: (id: string) => Promise<void>;
  updateSettings: (patch: Partial<ICPSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  importLeads: (rows: Lead[]) => Promise<void>;
  getLeadById: (id: string) => Lead | undefined;
  pendingAction: string | null;
  errorMessage: string | null;
  isLoading: boolean;
  clearError: () => void;
};

const storageKey = "deweb-lead-copilot-v1";
const LeadDataContext = React.createContext<LeadDataContextValue | null>(null);

const initialSnapshot: StoreSnapshot = {
  leads: seedLeads,
  analyses: seedAnalyses,
  messages: seedMessages,
  activities: seedActivities,
  followUps: seedFollowUps,
  settings: defaultICPSettings
};

const emptySnapshot: StoreSnapshot = {
  leads: [],
  analyses: [],
  messages: [],
  activities: [],
  followUps: [],
  settings: defaultICPSettings
};

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL?.trim();

const convexRefs = {
  createLead: makeFunctionReference<"mutation">("leads:createLead"),
  updateLead: makeFunctionReference<"mutation">("leads:updateLead"),
  getLead: makeFunctionReference<"query">("leads:getLead"),
  listLeads: makeFunctionReference<"query">("leads:listLeads"),
  updateLeadStatus: makeFunctionReference<"mutation">("leads:updateLeadStatus"),
  markLeadContacted: makeFunctionReference<"mutation">("leads:markLeadContacted"),
  importLeadsFromRows: makeFunctionReference<"mutation">("imports:importLeadsFromRows"),
  analyzeLead: makeFunctionReference<"action">("ai:analyzeLead"),
  generateMessages: makeFunctionReference<"action">("ai:generateMessages"),
  listAnalysesForLead: makeFunctionReference<"query">("analyses:listAnalysesForLead"),
  listMessagesForLead: makeFunctionReference<"query">("messages:listMessagesForLead"),
  markMessageCopied: makeFunctionReference<"mutation">("messages:markMessageCopied"),
  markMessageSentManually: makeFunctionReference<"mutation">("messages:markMessageSentManually"),
  listActivitiesForLead: makeFunctionReference<"query">("activities:listActivitiesForLead"),
  listFollowUpsForLead: makeFunctionReference<"query">("followUps:listFollowUpsForLead"),
  createFollowUp: makeFunctionReference<"mutation">("followUps:createFollowUp"),
  rescheduleFollowUp: makeFunctionReference<"mutation">("followUps:rescheduleFollowUp"),
  cancelFollowUp: makeFunctionReference<"mutation">("followUps:cancelFollowUp"),
  completeFollowUp: makeFunctionReference<"mutation">("followUps:completeFollowUp"),
  getSettings: makeFunctionReference<"query">("settings:getSettings"),
  updateSettings: makeFunctionReference<"mutation">("settings:updateSettings"),
  resetSettingsToDefaults: makeFunctionReference<"mutation">("settings:resetSettingsToDefaults")
};

function createId(prefix: string, seed: string): string {
  return `${prefix}_${seed.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function timestamp(value: unknown): number | null {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function isValidDueAt(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

type RemoteDoc<T> = T & {
  _id: string;
  _creationTime: number;
};

type RemoteLead = RemoteDoc<{
  companyName: string;
  industry?: string;
  city?: string;
  website?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  publicEmail?: string;
  publicPhone?: string;
  source: string;
  sourceUrl?: string;
  status: LeadStatus;
  priority: LeadPriority;
  leadScore?: number;
  observedProblem?: string;
  suggestedOffer?: string;
  estimatedValue?: number;
  lastContactedAt?: number;
  nextFollowUpAt?: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}>;

type RemoteAnalysis = RemoteDoc<Omit<LeadAnalysis, "id">>;
type RemoteMessage = RemoteDoc<Omit<GeneratedMessage, "id" | "copiedAt" | "sentManuallyAt"> & {
  copiedAt?: number;
  sentManuallyAt?: number;
}>;
type RemoteActivity = RemoteDoc<Omit<Activity, "id">>;
type RemoteFollowUp = RemoteDoc<Omit<FollowUp, "id" | "leadName" | "notes" | "completedAt" | "cancelledAt"> & {
  notes?: string;
  completedAt?: number;
  cancelledAt?: number;
}>;

function mapRemoteLead(lead: RemoteLead): Lead {
  return {
    id: lead._id,
    companyName: lead.companyName,
    industry: lead.industry ?? "",
    city: lead.city ?? "",
    website: lead.website ?? "",
    facebookUrl: lead.facebookUrl ?? "",
    instagramUrl: lead.instagramUrl ?? "",
    linkedinUrl: lead.linkedinUrl ?? "",
    publicEmail: lead.publicEmail ?? "",
    publicPhone: lead.publicPhone ?? "",
    source: lead.source ?? "Manual",
    sourceUrl: lead.sourceUrl ?? "",
    status: lead.status,
    priority: lead.priority,
    leadScore: lead.leadScore ?? null,
    observedProblem: lead.observedProblem ?? "",
    suggestedOffer: lead.suggestedOffer ?? "",
    estimatedValue: lead.estimatedValue ?? null,
    lastContactedAt: lead.lastContactedAt ?? null,
    nextFollowUpAt: lead.nextFollowUpAt ?? null,
    notes: lead.notes ?? "",
    doNotContact: lead.status === "do_not_contact",
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt
  };
}

function mapRemoteAnalysis(analysis: RemoteAnalysis): LeadAnalysis {
  return { ...analysis, id: analysis._id };
}

function mapRemoteMessage(message: RemoteMessage): GeneratedMessage {
  return {
    ...message,
    id: message._id,
    copiedAt: message.copiedAt ?? null,
    sentManuallyAt: message.sentManuallyAt ?? null
  };
}

function mapRemoteActivity(activityItem: RemoteActivity): Activity {
  return { ...activityItem, id: activityItem._id };
}

function mapRemoteFollowUp(followUp: RemoteFollowUp, leadName: string): FollowUp {
  return {
    ...followUp,
    id: followUp._id,
    leadName,
    notes: followUp.notes ?? "",
    completedAt: followUp.completedAt ?? null,
    cancelledAt: followUp.cancelledAt ?? null
  };
}

function toRemoteLeadInput(input: LeadInput) {
  return {
    companyName: input.companyName,
    industry: input.industry || undefined,
    city: input.city || undefined,
    website: input.website || undefined,
    facebookUrl: input.facebookUrl || undefined,
    instagramUrl: input.instagramUrl || undefined,
    linkedinUrl: input.linkedinUrl || undefined,
    publicEmail: input.publicEmail || undefined,
    publicPhone: input.publicPhone || undefined,
    source: input.source || undefined,
    sourceUrl: input.sourceUrl || undefined,
    notes: input.notes || undefined
  };
}

function toRemoteImportRow(row: Lead) {
  return {
    companyName: row.companyName,
    industry: row.industry || undefined,
    city: row.city || undefined,
    website: row.website || undefined,
    facebookUrl: row.facebookUrl || undefined,
    instagramUrl: row.instagramUrl || undefined,
    linkedinUrl: row.linkedinUrl || undefined,
    publicEmail: row.publicEmail || undefined,
    publicPhone: row.publicPhone || undefined,
    source: row.source || "CSV import",
    sourceUrl: row.sourceUrl || undefined,
    notes: row.notes || undefined
  };
}

function toRemoteLeadPatch(patch: Partial<Lead>) {
  const allowed: Array<keyof Lead> = [
    "companyName",
    "industry",
    "city",
    "website",
    "facebookUrl",
    "instagramUrl",
    "linkedinUrl",
    "publicEmail",
    "publicPhone",
    "source",
    "sourceUrl",
    "status",
    "priority",
    "leadScore",
    "observedProblem",
    "suggestedOffer",
    "estimatedValue",
    "lastContactedAt",
    "nextFollowUpAt",
    "notes"
  ];

  return Object.fromEntries(
    allowed
      .filter((key) => patch[key] !== undefined && patch[key] !== null)
      .map((key) => [key, patch[key]])
  );
}

async function loadRemoteSnapshot(client: ConvexHttpClient): Promise<StoreSnapshot> {
  const [remoteLeads, remoteSettings] = (await Promise.all([
    client.query(convexRefs.listLeads, { limit: 200 }),
    client.query(convexRefs.getSettings, {})
  ])) as [RemoteLead[], Partial<ICPSettings>];
  const leads = remoteLeads.map(mapRemoteLead);
  const leadNameById = new Map(leads.map((lead) => [lead.id, lead.companyName]));

  const relatedRows = await Promise.all(
    leads.map(async (lead) => {
      const [analysisRows, messageRows, activityRows, followUpRows] = await Promise.all([
        client.query(convexRefs.listAnalysesForLead, { leadId: lead.id }) as Promise<RemoteAnalysis[]>,
        client.query(convexRefs.listMessagesForLead, { leadId: lead.id }) as Promise<RemoteMessage[]>,
        client.query(convexRefs.listActivitiesForLead, { leadId: lead.id }) as Promise<RemoteActivity[]>,
        client.query(convexRefs.listFollowUpsForLead, { leadId: lead.id }) as Promise<RemoteFollowUp[]>
      ]);

      return {
        analyses: analysisRows.map(mapRemoteAnalysis),
        messages: messageRows.map(mapRemoteMessage),
        activities: activityRows.map(mapRemoteActivity),
        followUps: followUpRows.map((followUp) => mapRemoteFollowUp(followUp, leadNameById.get(lead.id) ?? "Unknown lead"))
      };
    })
  );

  return {
    leads,
    analyses: relatedRows.flatMap((row) => row.analyses).sort((left, right) => right.createdAt - left.createdAt),
    messages: relatedRows.flatMap((row) => row.messages).sort((left, right) => right.createdAt - left.createdAt),
    activities: relatedRows.flatMap((row) => row.activities).sort((left, right) => right.createdAt - left.createdAt),
    followUps: relatedRows.flatMap((row) => row.followUps).sort((left, right) => left.dueAt - right.dueAt),
    settings: normalizeICPSettings(remoteSettings)
  };
}

function migrateSnapshot(snapshot: StoreSnapshot): StoreSnapshot {
  return {
    leads: snapshot.leads.map((lead) => ({
      ...lead,
      lastContactedAt: timestamp(lead.lastContactedAt),
      nextFollowUpAt: timestamp(lead.nextFollowUpAt),
      createdAt: timestamp(lead.createdAt) ?? Date.now(),
      updatedAt: timestamp(lead.updatedAt) ?? Date.now()
    })),
    analyses: snapshot.analyses.map((analysis) => ({
      ...analysis,
      createdAt: timestamp(analysis.createdAt) ?? Date.now()
    })),
    messages: snapshot.messages.map((message) => ({
      ...message,
      createdAt: timestamp(message.createdAt) ?? Date.now(),
      copiedAt: timestamp(message.copiedAt),
      sentManuallyAt: timestamp(message.sentManuallyAt)
    })),
    activities: snapshot.activities.map((item) => ({
      ...item,
      description: item.description ?? (item as Activity & { body?: string }).body ?? "",
      createdAt: timestamp(item.createdAt) ?? Date.now()
    })),
    followUps: snapshot.followUps.map((followUp) => ({
      ...followUp,
      dueAt: timestamp(followUp.dueAt) ?? Date.now(),
      step:
        followUp.step && followUp.step !== "manual"
          ? followUp.step
          : (followUp as FollowUp & { stage?: number }).stage === 2
            ? "second_follow_up"
            : "custom_follow_up",
      status: followUp.status === "completed" || followUp.status === "cancelled" ? followUp.status : "open",
      notes: followUp.notes ?? (followUp as FollowUp & { note?: string }).note ?? "",
      createdAt: timestamp(followUp.createdAt) ?? Date.now(),
      completedAt: timestamp(followUp.completedAt),
      cancelledAt: timestamp(followUp.cancelledAt)
    })),
    settings: normalizeICPSettings(snapshot.settings)
  };
}

function activity(leadId: string, type: Activity["type"], description: string, now = Date.now()): Activity {
  return {
    id: createId("activity", `${leadId}_${type}`),
    leadId,
    type,
    description,
    createdAt: now
  };
}

export function LeadDataProvider({ children }: { children: React.ReactNode }) {
  const convexClient = React.useMemo(() => (convexUrl ? new ConvexHttpClient(convexUrl) : null), []);
  const [snapshot, setSnapshot] = React.useState<StoreSnapshot>(() => (convexClient ? emptySnapshot : initialSnapshot));
  const [pendingAction, setPendingAction] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(Boolean(convexClient));
  const canPersistRef = React.useRef(false);

  const refreshRemote = React.useCallback(async () => {
    if (!convexClient) {
      return null;
    }
    setIsLoading(true);
    try {
      const nextSnapshot = await loadRemoteSnapshot(convexClient);
      setSnapshot(nextSnapshot);
      setErrorMessage(null);
      return nextSnapshot;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not load Convex data.");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [convexClient]);

  React.useEffect(() => {
    if (convexClient) {
      return;
    }
    const id = window.setTimeout(() => {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        setSnapshot(migrateSnapshot(JSON.parse(saved) as StoreSnapshot));
      }
      canPersistRef.current = true;
    }, 0);

    return () => window.clearTimeout(id);
  }, [convexClient]);

  React.useEffect(() => {
    if (!convexClient && canPersistRef.current) {
      window.localStorage.setItem(storageKey, JSON.stringify(snapshot));
    }
  }, [convexClient, snapshot]);

  React.useEffect(() => {
    if (!convexClient) {
      return;
    }
    const id = window.setTimeout(() => {
      void refreshRemote();
    }, 0);

    return () => window.clearTimeout(id);
  }, [convexClient, refreshRemote]);

  const value = React.useMemo<LeadDataContextValue>(() => {
    const getLeadById = (id: string) => snapshot.leads.find((lead) => lead.id === id);

    const runAction = async <T,>(key: string, action: () => T | Promise<T>) => {
      setPendingAction(key);
      setErrorMessage(null);
      try {
        return await action();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Action failed.";
        setErrorMessage(message);
        throw error;
      } finally {
        setPendingAction(null);
      }
    };

    const updateLead = (id: string, patch: Partial<Lead>) => {
      setSnapshot((current) => ({
        ...current,
        leads: current.leads.map((lead) =>
          lead.id === id ? { ...lead, ...patch, updatedAt: Date.now() } : lead
        )
      }));

      if (convexClient) {
        const remotePatch = toRemoteLeadPatch(patch);
        if (Object.keys(remotePatch).length) {
          void convexClient
            .mutation(convexRefs.updateLead, { leadId: id, patch: remotePatch })
            .then(() => refreshRemote())
            .catch((error) => setErrorMessage(error instanceof Error ? error.message : "Could not update lead."));
        }
      }
    };

    const updateLeadStatus = async (id: string, status: LeadStatus) => {
      if (convexClient) {
        await runAction(`status:${id}`, async () => {
          await convexClient.mutation(convexRefs.updateLeadStatus, { leadId: id, status });
          await refreshRemote();
        });
        return;
      }

      await runAction(`status:${id}`, () => {
        const now = Date.now();
        setSnapshot((current) => {
          const lead = current.leads.find((item) => item.id === id);
          if (!lead) {
            return current;
          }
          const transition = applyLeadStatusTransition(lead, status, current.followUps, now);
          return {
            ...current,
            leads: current.leads.map((item) => (item.id === id ? transition.lead : item)),
            followUps: transition.followUps,
            activities: [
              ...transition.activities.map((item) => activity(id, item.type, item.description, now)),
              ...current.activities
            ]
          };
        });
      });
    };

    const addLead = async (input: LeadInput): Promise<Lead> => {
      if (convexClient) {
        return await runAction(`create:${input.companyName}`, async () => {
          const leadId = (await convexClient.mutation(convexRefs.createLead, toRemoteLeadInput(input))) as string;
          const nextSnapshot = await refreshRemote();
          const created = nextSnapshot?.leads.find((lead) => lead.id === leadId);
          if (!created) {
            const remoteLead = (await convexClient.query(convexRefs.getLead, { leadId })) as RemoteLead | null;
            if (remoteLead) {
              return mapRemoteLead(remoteLead);
            }
            throw new Error("Lead was created, but could not be loaded.");
          }
          return created;
        });
      }

      const now = Date.now();
      const lead: Lead = {
        id: createId("lead", input.companyName),
        companyName: input.companyName,
        industry: input.industry ?? "",
        city: input.city ?? "",
        website: input.website ?? "",
        facebookUrl: input.facebookUrl ?? "",
        instagramUrl: input.instagramUrl ?? "",
        linkedinUrl: input.linkedinUrl ?? "",
        publicEmail: input.publicEmail ?? "",
        publicPhone: input.publicPhone ?? "",
        source: input.source ?? "Manual",
        sourceUrl: input.sourceUrl ?? "",
        status: input.status ?? "new",
        priority: input.priority ?? "medium",
        leadScore: null,
        observedProblem: "",
        suggestedOffer: "",
        estimatedValue: input.estimatedValue ?? null,
        lastContactedAt: null,
        nextFollowUpAt: null,
        notes: input.notes ?? "",
        doNotContact: input.doNotContact ?? false,
        createdAt: now,
        updatedAt: now
      };

      setSnapshot((current) => ({
        ...current,
        leads: [lead, ...current.leads],
        activities: [activity(lead.id, "created", "Lead created.", now), ...current.activities]
      }));

      return lead;
    };

    const analyzeLead = async (id: string) => {
      if (convexClient) {
        return await runAction(`analyze:${id}`, async () => {
          const result = (await convexClient.action(convexRefs.analyzeLead, { leadId: id })) as
            | { ok: true; data: Omit<LeadAnalysis, "id" | "leadId" | "createdAt"> }
            | { ok: false; error: string };
          if (!result.ok) {
            throw new Error(result.error);
          }
          const nextSnapshot = await refreshRemote();
          return nextSnapshot?.analyses.find((item) => item.leadId === id) ?? null;
        });
      }

      return await runAction(`analyze:${id}`, () => {
        const lead = getLeadById(id);
        if (!lead) {
          return null;
        }

        const now = Date.now();
        const analysis = createLocalAnalysisWithSettings(lead, snapshot.settings, now);
        const priority: LeadPriority = getPriorityForScore(analysis.leadScore);
        const recommendedStatus = getRecommendedStatus(lead, analysis);
        const statusActivity =
          (lead.status === "new" || lead.status === "research") && recommendedStatus !== lead.status
            ? recommendedStatus === "research"
              ? activity(id, "status_changed", "Lead marked as needs research.", now)
              : activity(id, "status_changed", `Lead marked as ${recommendedStatus}.`, now)
            : null;

        setSnapshot((current) => ({
          ...current,
          analyses: [analysis, ...current.analyses.filter((item) => item.leadId !== id)],
          leads: current.leads.map((item) =>
            item.id === id
              ? {
                  ...item,
                  leadScore: analysis.leadScore,
                  observedProblem: analysis.mainProblem,
                  suggestedOffer: analysis.suggestedOffer,
                  priority,
                  status: item.status === "new" || item.status === "research" ? recommendedStatus : item.status,
                  updatedAt: now
                }
              : item
          ),
          activities: [
            activity(id, "analysis_created", `AI analysis generated. Score: ${analysis.leadScore}, fit: ${analysis.fit}.`, now),
            ...(statusActivity ? [statusActivity] : []),
            ...current.activities
          ]
        }));

        return analysis;
      });
    };

    const generateMessages = async (id: string) => {
      if (convexClient) {
        return await runAction(`messages:${id}`, async () => {
          const result = (await convexClient.action(convexRefs.generateMessages, { leadId: id })) as
            | { ok: true; data: Array<Pick<GeneratedMessage, "type" | "body">> }
            | { ok: false; error: string };
          if (!result.ok) {
            throw new Error(result.error);
          }
          const nextSnapshot = await refreshRemote();
          return nextSnapshot?.messages.filter((message) => message.leadId === id) ?? [];
        });
      }

      return await runAction(`messages:${id}`, () => {
        const lead = getLeadById(id);
        if (!lead) {
          return [];
        }

        const now = Date.now();
        const generated = createLocalMessagesWithSettings(lead, snapshot.settings, now);

        setSnapshot((current) => ({
          ...current,
          messages: [...generated, ...current.messages.filter((message) => message.leadId !== id)],
          activities: [
            activity(id, "fallback_message_generated", `${generated.length} fallback outreach templates generated.`, now),
            ...current.activities
          ]
        }));

        return generated;
      });
    };

    const copyMessage = async (id: string) => {
      return await runAction(`copy:${id}`, async () => {
        const message = snapshot.messages.find((item) => item.id === id);
        if (!message) {
          return false;
        }

        let copied = false;
        if (navigator.clipboard) {
          try {
            await navigator.clipboard.writeText(message.body);
            copied = true;
          } catch {
            copied = false;
          }
        }

        if (!copied) {
          setErrorMessage("Clipboard is blocked. Select and copy the shown message manually.");
          return false;
        }

        if (convexClient) {
          await convexClient.mutation(convexRefs.markMessageCopied, { messageId: id });
          await refreshRemote();
          return true;
        }
        const now = Date.now();
        setSnapshot((current) => ({
          ...current,
          messages: current.messages.map((item) =>
            item.id === id ? { ...item, status: "copied", copiedAt: now } : item
          ),
          activities: [activity(message.leadId, "message_copied", `Message copied: ${message.type}.`, now), ...current.activities]
        }));
        return true;
      });
    };

    const markMessageSent = async (id: string) => {
      if (convexClient) {
        await runAction(`sent:${id}`, async () => {
          await convexClient.mutation(convexRefs.markMessageSentManually, { messageId: id });
          await refreshRemote();
        });
        return;
      }

      await runAction(`sent:${id}`, () => {
        const message = snapshot.messages.find((item) => item.id === id);
        const now = Date.now();
        setSnapshot((current) => {
          let leads = current.leads;
          let followUps = current.followUps;
          const newActivities = message
            ? [activity(message.leadId, "message_sent", `Message marked sent manually: ${message.type}.`, now)]
            : [];

          if (message) {
            const lead = current.leads.find((item) => item.id === message.leadId);
            const shouldMarkContacted =
              lead &&
              !["contacted", "replied", "proposal_sent", "won", "lost", "do_not_contact"].includes(lead.status);
            if (lead && shouldMarkContacted) {
              const transition = applyLeadStatusTransition(lead, "contacted", current.followUps, now);
              leads = current.leads.map((item) => (item.id === lead.id ? transition.lead : item));
              followUps = transition.followUps;
              newActivities.push(
                ...transition.activities.map((item) => activity(lead.id, item.type, item.description, now))
              );
            }
          }

          return {
            ...current,
            leads,
            followUps,
            messages: current.messages.map((item) =>
              item.id === id ? { ...item, status: "sent_manually", sentManuallyAt: now } : item
            ),
            activities: [...newActivities, ...current.activities]
          };
        });
      });
    };

    const copyAndMarkMessageSent = async (id: string) => {
      const copied = await copyMessage(id);
      if (!copied) {
        return false;
      }
      await markMessageSent(id);
      return true;
    };

    const markContacted = async (id: string) => {
      if (convexClient) {
        await runAction(`contacted:${id}`, async () => {
          await convexClient.mutation(convexRefs.markLeadContacted, { leadId: id });
          await refreshRemote();
        });
        return;
      }

      await runAction(`contacted:${id}`, () => {
        const now = Date.now();
        setSnapshot((current) => {
          const lead = current.leads.find((item) => item.id === id);
          if (!lead) {
            return current;
          }
          const transition = applyLeadStatusTransition(lead, "contacted", current.followUps, now);
          return {
            ...current,
            leads: current.leads.map((item) => (item.id === id ? transition.lead : item)),
            followUps: transition.followUps,
            activities: [
              ...transition.activities.map((item) => activity(id, item.type, item.description, now)),
              ...current.activities
            ]
          };
        });
      });
    };

    const markFollowUpDone = async (id: string) => {
      const existing = snapshot.followUps.find((item) => item.id === id);
      if (existing && existing.status !== "open") {
        setErrorMessage("Only open follow-ups can be completed.");
        return;
      }

      if (convexClient) {
        await runAction(`followup:${id}`, async () => {
          await convexClient.mutation(convexRefs.completeFollowUp, { followUpId: id });
          await refreshRemote();
        });
        return;
      }

      await runAction(`followup:${id}`, () => {
        const now = Date.now();
        setSnapshot((current) => {
          const followUp = current.followUps.find((item) => item.id === id);
          if (!followUp || followUp.status !== "open") {
            return current;
          }

          const result = resolveCompletedFollowUp(followUp, now);
          const followUps = current.followUps.map((item) => (item.id === id ? result.completed : item));
          if (result.next) {
            followUps.unshift(result.next);
          }
          const nextOpen = getNextOpenFollowUp(followUps, followUp.leadId);

          return {
            ...current,
            followUps,
            leads: current.leads.map((lead) =>
              lead.id === followUp.leadId
                ? { ...lead, nextFollowUpAt: nextOpen?.dueAt ?? null, updatedAt: now }
                : lead
            ),
            activities: [
              activity(followUp.leadId, "follow_up_done", `${followUp.notes} marked done.`, now),
              ...current.activities
            ]
          };
        });
      });
    };

    const createFollowUp = async (leadId: string, dueAt: number, notes = "Custom follow-up") => {
      if (!isValidDueAt(dueAt)) {
        setErrorMessage("Choose a valid follow-up date.");
        return;
      }

      if (convexClient) {
        await runAction(`followup:create:${leadId}`, async () => {
          await convexClient.mutation(convexRefs.createFollowUp, {
            leadId,
            dueAt,
            step: "custom_follow_up",
            notes
          });
          await refreshRemote();
        });
        return;
      }

      await runAction(`followup:create:${leadId}`, () => {
        const now = Date.now();
        setSnapshot((current) => {
          const lead = current.leads.find((item) => item.id === leadId);
          if (!lead) {
            return current;
          }
          const followUp = buildCustomFollowUp(lead, dueAt, notes, now);
          const followUps = [followUp, ...current.followUps];
          const nextOpen = getNextOpenFollowUp(followUps, leadId);
          return {
            ...current,
            followUps,
            leads: current.leads.map((item) =>
              item.id === leadId ? { ...item, nextFollowUpAt: nextOpen?.dueAt ?? null, updatedAt: now } : item
            ),
            activities: [
              activity(leadId, "follow_up_created", `Follow-up scheduled for ${new Date(dueAt).toLocaleDateString()}.`, now),
              ...current.activities
            ]
          };
        });
      });
    };

    const rescheduleFollowUp = async (id: string, dueAt: number, notes?: string) => {
      if (!isValidDueAt(dueAt)) {
        setErrorMessage("Choose a valid follow-up date.");
        return;
      }

      const existing = snapshot.followUps.find((item) => item.id === id);
      if (existing && existing.status !== "open") {
        setErrorMessage("Only open follow-ups can be rescheduled.");
        return;
      }

      if (convexClient) {
        await runAction(`followup:reschedule:${id}`, async () => {
          await convexClient.mutation(convexRefs.rescheduleFollowUp, { followUpId: id, dueAt, notes });
          await refreshRemote();
        });
        return;
      }

      await runAction(`followup:reschedule:${id}`, () => {
        const now = Date.now();
        setSnapshot((current) => {
          const followUp = current.followUps.find((item) => item.id === id);
          if (!followUp || followUp.status !== "open") {
            return current;
          }
          const followUps = current.followUps.map((item) =>
            item.id === id ? rescheduleFollowUpRule(item, dueAt, now, notes) : item
          );
          const nextOpen = getNextOpenFollowUp(followUps, followUp.leadId);
          return {
            ...current,
            followUps,
            leads: current.leads.map((lead) =>
              lead.id === followUp.leadId ? { ...lead, nextFollowUpAt: nextOpen?.dueAt ?? null, updatedAt: now } : lead
            ),
            activities: [
              activity(
                followUp.leadId,
                "follow_up_rescheduled",
                `Follow-up rescheduled to ${new Date(dueAt).toLocaleDateString()}.`,
                now
              ),
              ...current.activities
            ]
          };
        });
      });
    };

    const cancelFollowUp = async (id: string) => {
      const existing = snapshot.followUps.find((item) => item.id === id);
      if (existing && existing.status !== "open") {
        setErrorMessage("Only open follow-ups can be cancelled.");
        return;
      }

      if (convexClient) {
        await runAction(`followup:cancel:${id}`, async () => {
          await convexClient.mutation(convexRefs.cancelFollowUp, { followUpId: id });
          await refreshRemote();
        });
        return;
      }

      await runAction(`followup:cancel:${id}`, () => {
        const now = Date.now();
        setSnapshot((current) => {
          const followUp = current.followUps.find((item) => item.id === id);
          if (!followUp || followUp.status !== "open") {
            return current;
          }
          const followUps = current.followUps.map((item) => (item.id === id ? cancelFollowUpRule(item, now) : item));
          const nextOpen = getNextOpenFollowUp(followUps, followUp.leadId);
          return {
            ...current,
            followUps,
            leads: current.leads.map((lead) =>
              lead.id === followUp.leadId ? { ...lead, nextFollowUpAt: nextOpen?.dueAt ?? null, updatedAt: now } : lead
            ),
            activities: [
              activity(followUp.leadId, "follow_up_cancelled", `${followUp.notes || "Follow-up"} cancelled.`, now),
              ...current.activities
            ]
          };
        });
      });
    };

    const updateSettings = async (patch: Partial<ICPSettings>) => {
      if (convexClient) {
        await runAction("settings", async () => {
          await convexClient.mutation(convexRefs.updateSettings, { patch });
          await refreshRemote();
        });
        return;
      }

      await runAction("settings", () => {
        setSnapshot((current) => ({
          ...current,
          settings: normalizeICPSettings({ ...current.settings, ...patch })
        }));
      });
    };

    const resetSettings = async () => {
      if (convexClient) {
        await runAction("settings", async () => {
          await convexClient.mutation(convexRefs.resetSettingsToDefaults, {});
          await refreshRemote();
        });
        return;
      }

      await runAction("settings", () => {
        setSnapshot((current) => ({ ...current, settings: defaultICPSettings }));
      });
    };

    const importLeads = async (rows: Lead[]) => {
      if (convexClient) {
        await runAction("import", async () => {
          await convexClient.mutation(convexRefs.importLeadsFromRows, { rows: rows.map(toRemoteImportRow) });
          await refreshRemote();
        });
        return;
      }

      const now = Date.now();
      setSnapshot((current) => ({
        ...current,
        leads: [...rows, ...current.leads],
        activities: [
          ...rows.map((lead) => activity(lead.id, "created", "Lead imported from CSV.", now)),
          ...current.activities
        ]
      }));
    };

    return {
      ...snapshot,
      addLead,
      updateLead,
      updateLeadStatus,
      analyzeLead,
      generateMessages,
      copyMessage,
      markMessageSent,
      copyAndMarkMessageSent,
      markContacted,
      markFollowUpDone,
      createFollowUp,
      rescheduleFollowUp,
      cancelFollowUp,
      updateSettings,
      resetSettings,
      importLeads,
      getLeadById,
      pendingAction,
      errorMessage,
      isLoading,
      clearError: () => setErrorMessage(null)
    };
  }, [convexClient, errorMessage, isLoading, pendingAction, refreshRemote, snapshot]);

  return <LeadDataContext.Provider value={value}>{children}</LeadDataContext.Provider>;
}

export function useLeadData() {
  const context = React.useContext(LeadDataContext);
  if (!context) {
    throw new Error("useLeadData must be used within LeadDataProvider");
  }
  return context;
}
