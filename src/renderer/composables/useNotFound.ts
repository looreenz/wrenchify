import { useRoute, useRouter } from 'vue-router'

// Shows the not-found page while keeping the address the user opened.
export function useNotFound(): () => void {
  const route = useRoute()
  const router = useRouter()
  return (): void => {
    void router.replace({
      name: 'NotFound',
      params: { pathMatch: route.path.replace(/^\//, '').split('/') },
      query: route.query
    })
  }
}
