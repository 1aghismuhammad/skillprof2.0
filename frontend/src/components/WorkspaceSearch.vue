<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Search } from 'lucide-vue-next'
import { useSearchStore } from '../stores/search.js'
import { useProjectStore } from '../stores/projects.js'
import { useSkillStore } from '../stores/skills.js'

const SEARCH_DEBOUNCE_MS = 180

const router = useRouter()
const searchStore = useSearchStore()
const projectStore = useProjectStore()
const skillStore = useSkillStore()

const inputRef = ref(null)
const focused = ref(false)
const panelOpen = ref(false)
const draft = ref(searchStore.query)
const activeIndex = ref(-1)
const debounceTimer = ref(null)
const blurTimer = ref(null)

const keyword = computed(() => searchStore.query.trim().toLowerCase())

const panelVisible = computed(
  () => panelOpen.value && focused.value && searchStore.query.trim() !== '',
)

const matchedProjects = computed(() => {
  const q = keyword.value
  if (!q) return []
  return (projectStore.projects || [])
    .filter((p) => {
      const hay = [p.title, p.description].filter(Boolean).join(' ').toLowerCase()
      return hay.includes(q)
    })
    .slice(0, 5)
})

const matchedSkills = computed(() => {
  const q = keyword.value
  if (!q) return []
  return (skillStore.userSkills || [])
    .filter((s) => (s.status || 'active') === 'active')
    .filter((s) => {
      const hay = [s.skill_name, s.name, s.category].filter(Boolean).join(' ').toLowerCase()
      return hay.includes(q)
    })
    .slice(0, 5)
})

const flatResults = computed(() => {
  const rows = []
  for (const project of matchedProjects.value) {
    rows.push({ kind: 'project', project })
  }
  for (const skill of matchedSkills.value) {
    rows.push({ kind: 'skill', skill })
  }
  return rows
})

const hasResults = computed(() => flatResults.value.length > 0)

const activeDescendant = computed(() =>
  activeIndex.value >= 0 ? `search-opt-${activeIndex.value}` : undefined,
)

function clearDebounce() {
  if (debounceTimer.value != null) {
    clearTimeout(debounceTimer.value)
    debounceTimer.value = null
  }
}

function clearBlurTimer() {
  if (blurTimer.value != null) {
    clearTimeout(blurTimer.value)
    blurTimer.value = null
  }
}

function commitDraftNow() {
  clearDebounce()
  searchStore.setQuery(draft.value)
}

function onDraftInput(e) {
  draft.value = e.target.value
  clearDebounce()
  debounceTimer.value = setTimeout(() => {
    searchStore.setQuery(draft.value)
    debounceTimer.value = null
  }, SEARCH_DEBOUNCE_MS)
}

watch(
  () => searchStore.query,
  (q) => {
    if (q !== draft.value) {
      clearDebounce()
      draft.value = q
    }
    activeIndex.value = -1
  },
)

function onFocus() {
  clearBlurTimer()
  focused.value = true
  panelOpen.value = true
  searchStore.ensureIndex()
}

function onBlur() {
  clearBlurTimer()
  blurTimer.value = setTimeout(() => {
    focused.value = false
    blurTimer.value = null
  }, 120)
}

function snippet(text, max = 72) {
  const s = String(text || '').replace(/\s+/g, ' ').trim()
  if (!s) return ''
  return s.length > max ? `${s.slice(0, max)}…` : s
}

function goProject(project) {
  panelOpen.value = false
  router.push({ path: '/ai-skill-analyzer', query: { project: String(project.id) } })
}

function goSkill() {
  panelOpen.value = false
  router.push('/skill-profile')
}

function activateRow(index) {
  const row = flatResults.value[index]
  if (!row) return
  if (row.kind === 'project') goProject(row.project)
  else goSkill()
}

function onInputKeydown(e) {
  if (!panelVisible.value) return
  const total = flatResults.value.length
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (total === 0) return
    activeIndex.value = activeIndex.value < 0 ? 0 : (activeIndex.value + 1) % total
    return
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (total === 0) return
    activeIndex.value =
      activeIndex.value < 0 ? total - 1 : (activeIndex.value - 1 + total) % total
    return
  }
  if (e.key === 'Enter') {
    if (activeIndex.value >= 0) {
      e.preventDefault()
      commitDraftNow()
      activateRow(activeIndex.value)
    }
  }
}

function isEditableForeignTarget(target) {
  if (!target || target === inputRef.value) return false
  const tag = String(target.tagName || '').toLowerCase()
  if (tag === 'textarea') return true
  if (tag === 'input') return true
  if (target.isContentEditable) return true
  return false
}

function onGlobalKeydown(e) {
  if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
    if (isEditableForeignTarget(e.target)) return
    e.preventDefault()
    inputRef.value?.focus()
    return
  }
  if (e.key === 'Escape') {
    const inDialog = e.target?.closest?.('[role=dialog]')
    if (inDialog && e.target !== inputRef.value) return
    if (e.target !== inputRef.value && !panelVisible.value) return
    clearDebounce()
    searchStore.clearQuery()
    draft.value = ''
    panelOpen.value = false
    activeIndex.value = -1
    inputRef.value?.blur()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  clearDebounce()
  clearBlurTimer()
})
</script>

<template>
  <div class="workspace-search">
    <Search :size="19" />
    <input
      ref="inputRef"
      type="search"
      role="combobox"
      :value="draft"
      aria-label="Cari proyek atau skill aktif"
      aria-autocomplete="list"
      :aria-expanded="panelVisible ? 'true' : 'false'"
      aria-controls="workspace-search-list"
      :aria-activedescendant="activeDescendant"
      placeholder="Cari proyek atau skill aktif"
      autocomplete="off"
      @input="onDraftInput"
      @keydown="onInputKeydown"
      @focus="onFocus"
      @blur="onBlur"
    />
    <kbd>Ctrl K</kbd>

    <div
      v-if="panelVisible"
      id="workspace-search-list"
      class="search-panel"
      role="listbox"
      aria-label="Hasil pencarian"
    >
      <p v-if="searchStore.indexError" class="search-panel-msg is-error">{{ searchStore.indexError }}</p>
      <template v-else-if="hasResults">
        <div v-if="matchedProjects.length" class="search-group">
          <p class="search-group-title">Proyek</p>
          <button
            v-for="(project, i) in matchedProjects"
            :id="`search-opt-${i}`"
            :key="project.id"
            type="button"
            class="search-row"
            :class="{ 'is-active': activeIndex === i }"
            role="option"
            :aria-selected="activeIndex === i ? 'true' : 'false'"
            @mousedown.prevent="goProject(project)"
          >
            <strong>{{ project.title }}</strong>
            <span v-if="snippet(project.description)">{{ snippet(project.description) }}</span>
          </button>
        </div>
        <div v-if="matchedSkills.length" class="search-group">
          <p class="search-group-title">Skill aktif</p>
          <button
            v-for="(skill, j) in matchedSkills"
            :id="`search-opt-${matchedProjects.length + j}`"
            :key="skill.id || skill.skill_id"
            type="button"
            class="search-row"
            :class="{ 'is-active': activeIndex === matchedProjects.length + j }"
            role="option"
            :aria-selected="activeIndex === matchedProjects.length + j ? 'true' : 'false'"
            @mousedown.prevent="goSkill()"
          >
            <strong>{{ skill.skill_name || skill.name }}</strong>
            <span v-if="skill.category" class="search-category">{{ skill.category }}</span>
          </button>
        </div>
      </template>
      <p v-else class="search-panel-msg">Tidak ada proyek atau skill aktif yang cocok.</p>
    </div>
  </div>
</template>

<style scoped>
.workspace-search {
  position: relative;
}

.search-panel {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  z-index: 50;
  background: #17192e;
  border: 1px solid #343752;
  border-radius: 9px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
  padding: 8px;
  color: #e2e8f0;
  max-height: min(420px, 70vh);
  overflow: auto;
}

.search-group {
  margin-bottom: 6px;
}

.search-group:last-child {
  margin-bottom: 0;
}

.search-group-title {
  margin: 4px 8px 6px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 1.1px;
  color: #777c9e;
  text-transform: uppercase;
}

.search-row {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  border: 0;
  background: transparent;
  color: #e2e8f0;
  text-align: left;
  padding: 9px 10px;
  border-radius: 7px;
  cursor: pointer;
}

.search-row:hover,
.search-row.is-active {
  background: #252946;
}

.search-row.is-active {
  border-left: 2px solid #7c6bf2;
  padding-left: 8px;
}

.search-row strong {
  font-size: 13px;
  font-weight: 600;
}

.search-row span {
  font-size: 11px;
  color: #aeb5d4;
  line-height: 1.35;
}

.search-category {
  display: inline-block;
}

.search-panel-msg {
  margin: 8px 10px;
  font-size: 12px;
  color: #aeb5d4;
}

.search-panel-msg.is-error {
  color: #ffb4b4;
}
</style>
