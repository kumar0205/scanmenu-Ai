export function getRestaurant(restaurantId: string): Promise<Record<string, unknown> | null>;
export function getCategories(restaurantId: string): Promise<Array<Record<string, unknown>>>;
export function getItemsByCategory(restaurantId: string, categoryId: string): Promise<Array<Record<string, unknown>>>;
export function searchItems(restaurantId: string, term: string): Promise<Array<Record<string, unknown>>>;

