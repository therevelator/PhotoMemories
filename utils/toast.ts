import { createStore } from './store';

export const toastStore = createStore<{ id: number; text: string } | null>(null);

export const showToast = (text: string) => toastStore.set({ id: Date.now(), text });
