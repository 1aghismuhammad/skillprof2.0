import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useProjectStore } from './projects.js'
import { useSkillStore } from './skills.js'

export const useSearchStore = defineStore('search', () => {
  const query = ref('')
  const indexError = ref('')
  const loadingIndex = ref(false)

  let indexLoaded = false
  let indexPromise = null

  function setQuery(value) {
    query.value = String(value ?? '').slice(0, 80)
  }

  function clearQuery() {
    query.value = ''
    indexError.value = ''
  }

  function invalidateIndex() {
    indexLoaded = false
  }

  async function ensureIndex() {
    if (indexLoaded) return
    if (indexPromise) return indexPromise

    loadingIndex.value = true
    indexPromise = (async () => {
      try {
        const projectStore = useProjectStore()
        const skillStore = useSkillStore()
        await Promise.all([
          projectStore.fetchProjects(),
          skillStore.fetchUserSkills({ status: 'active' }),
        ])
        indexLoaded = true
        indexError.value = ''
      } catch (err) {
        indexError.value = err?.message || 'Gagal memuat indeks pencarian.'
      } finally {
        loadingIndex.value = false
        indexPromise = null
      }
    })()

    return indexPromise
  }

  return {
    query,
    indexError,
    loadingIndex,
    setQuery,
    clearQuery,
    invalidateIndex,
    ensureIndex,
  }
})
