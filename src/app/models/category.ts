export enum Category {
    MOVIES = 'movies',
    OBJECTS = 'objects',
    ANIMALS = 'animals',
    CELEBRITIES = 'celebrities',
}

export interface CategoryOption {
    value: Category
    label: string
    icon: string
}

export const CATEGORY_OPTIONS: CategoryOption[] = [
    { value: Category.MOVIES, label: 'Películas', icon: '🎬' },
    { value: Category.OBJECTS, label: 'Objetos cotidianos', icon: '🎒' },
    { value: Category.ANIMALS, label: 'Animales', icon: '🦁' },
    { value: Category.CELEBRITIES, label: 'Famosos', icon: '⭐' },
]
