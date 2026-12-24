export const levels = ["None", "Low", "Medium", "High", "Urgent"],
  statuses = ["To Do", "In Progress", "Completed"];
export type Project = {
  id: string;
  name: string;
  description: string;
  icon: string;
  position: number;
  archived: boolean;
};
export type Task = {
  id: string;
  title: string;
  description: string;
  project_id: string | null;
  due: string | null;
  start_date: string | null;
  minutes: number;
  priority: number;
  status: number;
  completed_at: string | null;
  updated_at: string;
  position: number;
  archived: boolean;
  deleted: boolean;
  repeat: string;
  interval_days: number;
  weekdays: number[];
  previous_id: string | null;
  labels: string[];
  subtasks: { title: string; done: boolean }[];
};
export type Data = {
  tasks: Task[];
  projects: Project[];
  name: string;
  prefs: {
    light: boolean;
    view: string;
    alerts: boolean;
    notify: boolean;
    group: string;
    sort: string;
  };
};
export type Delta = Partial<Data> & { remove?: string; purge?: string[] };
