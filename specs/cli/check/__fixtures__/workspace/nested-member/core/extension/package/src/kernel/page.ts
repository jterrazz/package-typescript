import { stored } from '../adapters/store.js';

export function paged(name: string): string {
    return stored(name);
}
