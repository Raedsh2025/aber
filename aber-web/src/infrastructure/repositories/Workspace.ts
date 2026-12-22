import { http } from '../http/httpClient';
export async function read<T>(path: string): Promise<T> {
  return (await http.get<{ data: T }>(path)).data.data;
}
export async function save(path: string, data: object, method: 'post' | 'patch' | 'put' = 'post') {
  await http[method](path, data);
}
