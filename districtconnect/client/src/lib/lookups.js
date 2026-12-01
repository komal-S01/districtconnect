import useFetch from './useFetch';

export const useDepartments = () => useFetch('/departments', []).data || [];
export const useDirectory = () => useFetch('/users/directory', []).data || [];

export const BLOCKS = ['Khagaria', 'Gogri', 'Parbatta', 'Beldaur', 'Chautham', 'Alauli', 'Mansi', 'All blocks'];
