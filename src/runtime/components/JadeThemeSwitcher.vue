<template>
  <div
    ref="rootRef"
    class="jade-theme-switcher"
    :class="{ 'jade-theme-switcher--dark': darkMode }"
    @focusout="handleFocusOut"
  >
    <span
      class="jade-theme-switcher__sr-only"
      role="status"
      aria-live="polite"
    >{{ announcement }}</span>

    <button
      ref="triggerRef"
      type="button"
      class="jade-theme-switcher__trigger"
      :class="{ 'jade-theme-switcher__trigger--visible': visible, 'jade-theme-switcher__trigger--open': open, 'jade-theme-switcher__trigger--labeled': showLabel }"
      :aria-label="triggerName"
      :title="triggerName"
      :aria-expanded="open"
      aria-haspopup="menu"
      :style="buttonStyle"
      @click="toggleOpen"
    >
      <template v-if="activeIcon">
        <span
          v-if="activeIcon.format === 'emote'"
          :key="activeIconKey"
          class="jade-icon jade-icon--emoji"
          aria-hidden="true"
        >{{ activeIcon.value }}</span>
        <JadeIcon
          v-else
          :key="activeIconKey"
          :icon="activeIcon.value"
          :mode="activeIcon.format"
          aria-hidden="true"
        />
      </template>
      <span
        v-if="showLabel"
        class="jade-theme-switcher__trigger-label"
      >{{ triggerLabel }}</span>
    </button>

    <Transition name="jade-theme-switcher-menu">
      <div
        v-show="open"
        ref="menuRef"
        class="jade-theme-switcher__menu"
        :class="{ 'jade-theme-switcher__menu--above': placeAbove }"
        :style="menuStyle"
        role="menu"
        tabindex="-1"
        :aria-label="resolvedLabel"
        @keydown="handleMenuKeydown"
      >
        <div
          v-if="view === 'settings'"
          key="settings"
          class="jade-theme-switcher__view jade-theme-switcher__view--settings"
        >
          <div class="jade-theme-switcher__header">
            <button
              type="button"
              role="menuitem"
              class="jade-theme-switcher__icon-button"
              :aria-label="backLabel"
              :title="backLabel"
              @click="showView('main')"
            >
              <span
                v-if="icons.back?.format === 'emote'"
                class="jade-icon jade-icon--emoji"
                aria-hidden="true"
              >{{ icons.back.value }}</span>
              <JadeIcon
                v-else-if="icons.back"
                :icon="icons.back.value"
                :mode="icons.back.format"
                aria-hidden="true"
              />
            </button>
            <div
              class="jade-theme-switcher__heading"
              aria-hidden="true"
            >
              {{ settingsHeading }}
            </div>
          </div>

          <div
            class="jade-theme-switcher__separator"
            role="separator"
          />

          <div
            class="jade-theme-switcher__group"
            role="group"
            :aria-label="settingsHeading"
          >
            <button
              v-for="option in settingsOptions"
              :key="option.key"
              type="button"
              role="menuitemcheckbox"
              class="jade-theme-switcher__item jade-theme-switcher__item--toggle"
              :class="{ 'jade-theme-switcher__item--on': option.enabled }"
              :aria-checked="option.enabled"
              @click="toggleOption(option)"
            >
              <span
                v-if="option.icon?.format === 'emote'"
                class="jade-icon jade-icon--emoji jade-theme-switcher__item-icon"
                aria-hidden="true"
              >{{ option.icon.value }}</span>
              <JadeIcon
                v-else-if="option.icon"
                class="jade-theme-switcher__item-icon"
                :icon="option.icon.value"
                :mode="option.icon.format"
                aria-hidden="true"
              />
              <span class="jade-theme-switcher__item-text">
                <span class="jade-theme-switcher__item-title">{{ option.title }}</span>
                <span
                  v-if="option.description"
                  class="jade-theme-switcher__item-description"
                >{{ option.description }}</span>
              </span>
              <span
                class="jade-theme-switcher__switch"
                aria-hidden="true"
              />
            </button>
          </div>

          <a
            class="jade-theme-switcher__credit"
            role="menuitem"
            :href="SWITCHER_CREDIT.url"
            target="_blank"
            rel="noopener"
          >{{ SWITCHER_CREDIT.name }}</a>
        </div>

        <div
          v-else
          :key="view"
          class="jade-theme-switcher__view"
          :class="view === 'main' ? undefined : `jade-theme-switcher__view--${view}`"
        >
          <div class="jade-theme-switcher__header">
            <button
              v-if="view !== 'main'"
              type="button"
              role="menuitem"
              class="jade-theme-switcher__icon-button"
              :aria-label="backLabel"
              :title="backLabel"
              @click="showView('main')"
            >
              <span
                v-if="icons.back?.format === 'emote'"
                class="jade-icon jade-icon--emoji"
                aria-hidden="true"
              >{{ icons.back.value }}</span>
              <JadeIcon
                v-else-if="icons.back"
                :icon="icons.back.value"
                :mode="icons.back.format"
                aria-hidden="true"
              />
            </button>
            <button
              v-else-if="labAvailable"
              type="button"
              role="menuitem"
              class="jade-theme-switcher__icon-button jade-theme-switcher__lab-button"
              :aria-label="labLabel"
              :title="labLabel"
              aria-haspopup="dialog"
              @click="openEditor"
            >
              <span
                v-if="icons.customize?.format === 'emote'"
                class="jade-icon jade-icon--emoji"
                aria-hidden="true"
              >{{ icons.customize.value }}</span>
              <JadeIcon
                v-else-if="icons.customize"
                :icon="icons.customize.value"
                :mode="icons.customize.format"
                aria-hidden="true"
              />
            </button>
            <div
              class="jade-theme-switcher__heading"
              aria-hidden="true"
            >
              {{ viewHeading }}
            </div>
            <button
              v-if="view === 'main' && settingsOptions.length > 0"
              type="button"
              role="menuitem"
              class="jade-theme-switcher__icon-button"
              :aria-label="settingsHeading"
              :title="settingsHeading"
              @click="showView('settings')"
            >
              <span
                v-if="icons.settings?.format === 'emote'"
                class="jade-icon jade-icon--emoji"
                aria-hidden="true"
              >{{ icons.settings.value }}</span>
              <JadeIcon
                v-else-if="icons.settings"
                :icon="icons.settings.value"
                :mode="icons.settings.format"
                aria-hidden="true"
              />
            </button>
          </div>

          <div
            v-if="view === 'main'"
            class="jade-theme-switcher__separator"
            role="separator"
          />

          <div
            v-if="view === 'main'"
            class="jade-theme-switcher__group"
            role="group"
            :aria-label="modeHeading"
          >
            <div
              class="jade-theme-switcher__subheading"
              aria-hidden="true"
            >
              {{ modeHeading }}
            </div>
            <div class="jade-theme-switcher__modes">
              <button
                v-for="item in modes"
                :key="item.value"
                type="button"
                role="menuitemradio"
                class="jade-theme-switcher__item jade-theme-switcher__item--mode"
                :class="{ 'jade-theme-switcher__item--active': item.value === mode.preference.value }"
                :aria-checked="item.value === mode.preference.value"
                @click="selectMode(item.value)"
              >
                <span
                  v-if="item.icon?.format === 'emote'"
                  class="jade-icon jade-icon--emoji jade-theme-switcher__item-icon"
                  aria-hidden="true"
                >{{ item.icon.value }}</span>
                <JadeIcon
                  v-else-if="item.icon"
                  class="jade-theme-switcher__item-icon"
                  :icon="item.icon.value"
                  :mode="item.icon.format"
                  aria-hidden="true"
                />
                <span>{{ item.name }}</span>
              </button>
            </div>
          </div>

          <template
            v-for="section in themeSections"
            :key="section.key"
          >
            <div
              class="jade-theme-switcher__separator"
              role="separator"
            />

            <div
              class="jade-theme-switcher__group"
              role="group"
              :aria-label="section.heading"
            >
              <div
                v-if="view === 'main'"
                class="jade-theme-switcher__subheading"
                aria-hidden="true"
              >
                {{ section.heading }}
              </div>
              <button
                v-for="item in section.items"
                :key="item.value"
                type="button"
                role="menuitemradio"
                class="jade-theme-switcher__item jade-theme-switcher__item--theme"
                :class="{ 'jade-theme-switcher__item--active': item.value === theme.preference.value }"
                :aria-checked="item.value === theme.preference.value"
                :style="themeColors[item.value]"
                @click="selectTheme(item.value)"
              >
                <span
                  v-if="item.icon?.format === 'emote'"
                  class="jade-icon jade-icon--emoji jade-theme-switcher__item-icon"
                  aria-hidden="true"
                >{{ item.icon.value }}</span>
                <JadeIcon
                  v-else-if="item.icon"
                  class="jade-theme-switcher__item-icon"
                  :icon="item.icon.value"
                  :mode="item.icon.format"
                  aria-hidden="true"
                />
                <span class="jade-theme-switcher__item-name">{{ item.name }}</span>
              </button>
            </div>
          </template>

          <!-- Every seasonal theme, one button each, picked right here -->
          <template v-if="view === 'main' && seasonalThemes.length > 0">
            <div
              class="jade-theme-switcher__separator"
              role="separator"
            />
            <div
              class="jade-theme-switcher__group"
              role="group"
              :aria-label="seasonalLabel"
            >
              <div
                class="jade-theme-switcher__subheading"
                aria-hidden="true"
              >
                {{ seasonalLabel }}
              </div>
              <div class="jade-theme-switcher__seasons">
                <button
                  v-for="item in seasonalThemes"
                  :key="item.value"
                  type="button"
                  role="menuitemradio"
                  class="jade-theme-switcher__season"
                  :class="{ 'jade-theme-switcher__season--active': item.value === theme.preference.value }"
                  :aria-checked="item.value === theme.preference.value"
                  :aria-label="describeSeason(item)"
                  :title="describeSeason(item)"
                  :style="themeColors[item.value]"
                  @click="selectTheme(item.value)"
                >
                  <span
                    v-if="item.icon?.format === 'emote'"
                    class="jade-icon jade-icon--emoji jade-theme-switcher__season-icon"
                    aria-hidden="true"
                  >{{ item.icon.value }}</span>
                  <JadeIcon
                    v-else-if="item.icon"
                    class="jade-theme-switcher__season-icon"
                    :icon="item.icon.value"
                    :mode="item.icon.format"
                    aria-hidden="true"
                  />
                  <span
                    v-else
                    class="jade-theme-switcher__season-icon"
                    aria-hidden="true"
                  >{{ Array.from(item.name)[0] }}</span>
                </button>
              </div>
              <!-- The one in use, else the one in season today: the icons
                   alone don't name it on a touch screen -->
              <div
                v-if="shownSeason"
                class="jade-theme-switcher__season-caption"
                aria-hidden="true"
              >
                <span
                  class="jade-theme-switcher__item-name jade-theme-switcher__season-name"
                  :style="themeColors[shownSeason.value]"
                >{{ shownSeason.name }}</span>
                <span
                  v-if="seasons[shownSeason.value]"
                  class="jade-theme-switcher__item-season"
                >{{ seasons[shownSeason.value]!.label }}</span>
              </div>
            </div>
          </template>

          <!-- The accessibility themes have a screen of their own -->
          <template v-if="view === 'main' && accessibilityThemes.length > 0">
            <div
              class="jade-theme-switcher__separator"
              role="separator"
            />
            <button
              type="button"
              role="menuitem"
              class="jade-theme-switcher__item jade-theme-switcher__item--theme jade-theme-switcher__item--section jade-theme-switcher__item--accessibility"
              :class="{ 'jade-theme-switcher__item--active': accessibilityInUse }"
              aria-haspopup="true"
              @click="showView('accessibility')"
            >
              <span
                v-if="icons.accessibility?.format === 'emote'"
                class="jade-icon jade-icon--emoji jade-theme-switcher__item-icon"
                aria-hidden="true"
              >{{ icons.accessibility.value }}</span>
              <JadeIcon
                v-else-if="icons.accessibility"
                class="jade-theme-switcher__item-icon"
                :icon="icons.accessibility.value"
                :mode="icons.accessibility.format"
                aria-hidden="true"
              />
              <span class="jade-theme-switcher__item-text">
                <span class="jade-theme-switcher__item-name">{{ accessibilityEntryLabel }}</span>
                <!-- Which one is on, without opening the screen -->
                <span
                  v-if="accessibilityInUse"
                  class="jade-theme-switcher__item-detail"
                >
                  <span class="jade-theme-switcher__item-name jade-theme-switcher__item-current">{{ accessibilityInUse.name }}</span>
                </span>
              </span>
              <span
                v-if="icons.forward?.format === 'emote'"
                class="jade-icon jade-icon--emoji jade-theme-switcher__item-forward"
                aria-hidden="true"
              >{{ icons.forward.value }}</span>
              <JadeIcon
                v-else-if="icons.forward"
                class="jade-theme-switcher__item-forward"
                :icon="icons.forward.value"
                :mode="icons.forward.format"
                aria-hidden="true"
              />
            </button>
          </template>

          <!-- After a change that won't be remembered (no consent yet): a
               reminder at the bottom that saves right here, so the visitor
               doesn't have to find "Save changes" in the settings. -->
          <Transition
            name="jade-theme-switcher-prompt"
            @after-enter="revealPrompt"
            @after-leave="updatePlacement"
          >
            <div
              v-if="showSavePrompt || justSaved"
              class="jade-theme-switcher__prompt"
            >
              <div class="jade-theme-switcher__prompt-inner">
                <div
                  class="jade-theme-switcher__separator"
                  role="separator"
                />
                <div
                  v-if="justSaved"
                  class="jade-theme-switcher__prompt-row jade-theme-switcher__prompt-row--saved"
                >
                  <span aria-hidden="true">✓</span>
                  <span>{{ promptSavedLabel }}</span>
                </div>
                <div
                  v-else
                  class="jade-theme-switcher__prompt-row"
                >
                  <span
                    :id="promptTextId"
                    class="jade-theme-switcher__item-text"
                  >
                    <span class="jade-theme-switcher__prompt-title">{{ promptTitle }}</span>
                    <span class="jade-theme-switcher__item-description">{{ promptDescription }}</span>
                  </span>
                  <button
                    type="button"
                    role="menuitem"
                    class="jade-theme-switcher__prompt-button jade-theme-switcher__prompt-button--save"
                    :aria-describedby="promptTextId"
                    @click="saveFromPrompt"
                  >
                    {{ promptSaveLabel }}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="jade-theme-switcher__prompt-button jade-theme-switcher__prompt-button--dismiss"
                    :aria-label="promptDismissLabel"
                    :title="promptDismissLabel"
                    @click="dismissPrompt"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
              </div>
            </div>
          </Transition>
        </div>
      </div>
    </Transition>

    <!-- At the end of <body>: a drawer has to cover the screen whatever the
         switcher sits in. The wrapper carries the switcher's colors there. -->
    <Teleport
      v-if="labOpen"
      to="body"
    >
      <div
        ref="labRef"
        class="jade-theme-switcher jade-theme-switcher--drawer"
        :class="{ 'jade-theme-switcher--dark': darkMode }"
      >
        <Transition
          name="jade-theme-switcher-lab"
          appear
        >
          <ThemeLabPanel
            :export-config="exportConfig"
            @close="closeEditor"
          />
        </Transition>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick, useId, defineAsyncComponent } from 'vue'
import { useRuntimeConfig } from '#app'
import { useJade } from '../composables/useJade'
import { getDefaultSelection, getSeasonDates } from '../../shared/utils/theme-resolve'
import { resolveThemeIcon } from '../../shared/utils/icon'
import type { ResolvedThemeIcon, ThemeIconFormat } from '../../shared/utils/icon'
import { SWITCHER_CREDIT, SWITCHER_ICONS } from '../../shared/constants'
import { switcherThemeColor } from '../../shared/utils/switcher-color'
import type { ThemeModePreference } from '../../shared/types'
// Imported directly (not auto-imported) so the switcher still works with
// `icon: false`: <JadeIcon> isn't registered then, and theme icons all
// resolve to emoji, which render as plain text above without needing it.
import JadeIcon from './JadeIcon.vue'

// `color.lab`: the color editor, downloaded the first time it is opened
const ThemeLabPanel = defineAsyncComponent(() => import('./ThemeLabPanel.vue'))

// The component's own strings (default label and screen-reader announcement)
// — translated into the same languages theme-name translations already
// support (see LOCALE_MAP in shared/constants.ts), via the module's own
// locale mechanism (`locale.translate`). An explicit `label` prop always
// takes priority.
const LABEL_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Cores do site',
  'en-US': 'Website color',
  'es-ES': 'Color del sitio',
  'fr-FR': 'Couleur du site',
  'de-DE': 'Website-Farbe',
  'it-IT': 'Colore del sito',
  'ja-JP': 'サイトの色',
  'ko-KR': '사이트 색상',
  'zh-CN': '网站颜色',
}

const CHANGED_ANNOUNCEMENT_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Cores do site alteradas para {theme}',
  'en-US': 'Website color changed to {theme}',
  'es-ES': 'Color del sitio cambiado a {theme}',
  'fr-FR': 'Couleur du site changée pour {theme}',
  'de-DE': 'Website-Farbe geändert zu {theme}',
  'it-IT': 'Colore del sito cambiato in {theme}',
  'ja-JP': 'サイトの色が{theme}に変更されました',
  'ko-KR': '사이트 색상이 {theme}(으)로 변경되었습니다',
  'zh-CN': '网站颜色已更改为{theme}',
}

const MODE_HEADING_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Modo',
  'en-US': 'Mode',
  'es-ES': 'Modo',
  'fr-FR': 'Mode',
  'de-DE': 'Modus',
  'it-IT': 'Modalità',
  'ja-JP': 'モード',
  'ko-KR': '모드',
  'zh-CN': '模式',
}

const THEME_HEADING_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Tema',
  'en-US': 'Theme',
  'es-ES': 'Tema',
  'fr-FR': 'Thème',
  'de-DE': 'Thema',
  'it-IT': 'Tema',
  'ja-JP': 'テーマ',
  'ko-KR': '테마',
  'zh-CN': '主题',
}

const ACCESSIBILITY_ENTRY_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Temas de acessibilidade',
  'en-US': 'Accessibility themes',
  'es-ES': 'Temas de accesibilidad',
  'fr-FR': 'Thèmes d’accessibilité',
  'de-DE': 'Barrierefreie Themen',
  'it-IT': 'Temi di accessibilità',
  'ja-JP': 'アクセシビリティテーマ',
  'ko-KR': '접근성 테마',
  'zh-CN': '无障碍主题',
}

const ACCESSIBILITY_HEADING_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Acessibilidade',
  'en-US': 'Accessibility',
  'es-ES': 'Accesibilidad',
  'fr-FR': 'Accessibilité',
  'de-DE': 'Barrierefreiheit',
  'it-IT': 'Accessibilità',
  'ja-JP': 'アクセシビリティ',
  'ko-KR': '접근성',
  'zh-CN': '无障碍',
}

const SEASONAL_ENTRY_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Temas sazonais',
  'en-US': 'Seasonal themes',
  'es-ES': 'Temas de temporada',
  'fr-FR': 'Thèmes saisonniers',
  'de-DE': 'Saisonale Themen',
  'it-IT': 'Temi stagionali',
  'ja-JP': '季節のテーマ',
  'ko-KR': '시즌 테마',
  'zh-CN': '季节主题',
}

const MODE_CHANGED_ANNOUNCEMENT_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Modo alterado para {mode}',
  'en-US': 'Mode changed to {mode}',
  'es-ES': 'Modo cambiado a {mode}',
  'fr-FR': 'Mode changé pour {mode}',
  'de-DE': 'Modus geändert zu {mode}',
  'it-IT': 'Modalità cambiata in {mode}',
  'ja-JP': 'モードが{mode}に変更されました',
  'ko-KR': '모드가 {mode}(으)로 변경되었습니다',
  'zh-CN': '模式已更改为{mode}',
}

const SETTINGS_HEADING_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Configurações',
  'en-US': 'Settings',
  'es-ES': 'Configuración',
  'fr-FR': 'Paramètres',
  'de-DE': 'Einstellungen',
  'it-IT': 'Impostazioni',
  'ja-JP': '設定',
  'ko-KR': '설정',
  'zh-CN': '设置',
}

const BACK_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Voltar',
  'en-US': 'Back',
  'es-ES': 'Volver',
  'fr-FR': 'Retour',
  'de-DE': 'Zurück',
  'it-IT': 'Indietro',
  'ja-JP': '戻る',
  'ko-KR': '뒤로',
  'zh-CN': '返回',
}

const CUSTOMIZE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Personalizar cores',
  'en-US': 'Customize colors',
  'es-ES': 'Personalizar colores',
  'fr-FR': 'Personnaliser les couleurs',
  'de-DE': 'Farben anpassen',
  'it-IT': 'Personalizza i colori',
  'ja-JP': '色をカスタマイズ',
  'ko-KR': '색상 사용자 지정',
  'zh-CN': '自定义颜色',
}

// The settings' titles are kept short: they never wrap (see
// `.jade-theme-switcher__item-title`).
const SAVE_TITLE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Salvar alterações',
  'en-US': 'Save changes',
  'es-ES': 'Guardar cambios',
  'fr-FR': 'Enregistrer',
  'de-DE': 'Speichern',
  'it-IT': 'Salva modifiche',
  'ja-JP': '変更を保存',
  'ko-KR': '변경 사항 저장',
  'zh-CN': '保存更改',
}

const SAVE_DESCRIPTION_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Lembrar suas escolhas ao voltar ao site (usa cookies)',
  'en-US': 'Remember your choices next time you visit (uses cookies)',
  'es-ES': 'Recordar tus elecciones la próxima vez (usa cookies)',
  'fr-FR': 'Retrouver vos choix à la prochaine visite (cookies)',
  'de-DE': 'Deine Auswahl beim nächsten Besuch behalten (Cookies)',
  'it-IT': 'Ricordare le tue scelte alla prossima visita (usa cookie)',
  'ja-JP': '次回のアクセス時も選択を保持します（Cookieを使用）',
  'ko-KR': '다음 방문 때도 선택을 유지합니다 (쿠키 사용)',
  'zh-CN': '下次访问时保留你的选择（使用 Cookie）',
}

const SCROLLBAR_TITLE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Rolagem personalizada',
  'en-US': 'Custom scrollbar',
  'es-ES': 'Scroll personalizado',
  'fr-FR': 'Défilement stylisé',
  'de-DE': 'Eigene Scrollleiste',
  'it-IT': 'Scroll personalizzato',
  'ja-JP': 'カスタムスクロールバー',
  'ko-KR': '사용자 지정 스크롤바',
  'zh-CN': '自定义滚动条',
}

const CURSOR_TITLE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Cursor personalizado',
  'en-US': 'Custom cursor',
  'es-ES': 'Cursor personalizado',
  'fr-FR': 'Curseur stylisé',
  'de-DE': 'Eigener Mauszeiger',
  'it-IT': 'Cursore personalizzato',
  'ja-JP': 'カスタムカーソル',
  'ko-KR': '사용자 지정 커서',
  'zh-CN': '自定义光标',
}

// A seasonal theme's dates, next to its name: day and month in the order
// and digits of the locale (`Intl`), joined by these.
const SEASON_RANGE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': '{start} a {end}',
  'en-US': '{start} – {end}',
  'es-ES': '{start} a {end}',
  'fr-FR': '{start} – {end}',
  'de-DE': '{start} – {end}',
  'it-IT': '{start} – {end}',
  'ja-JP': '{start}～{end}',
  'ko-KR': '{start}~{end}',
  'zh-CN': '{start}至{end}',
}

// The save reminder at the bottom of the menu (see showSavePrompt).
const PROMPT_TITLE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Lembrar suas escolhas?',
  'en-US': 'Remember your choices?',
  'es-ES': '¿Recordar tus elecciones?',
  'fr-FR': 'Retenir vos choix ?',
  'de-DE': 'Auswahl merken?',
  'it-IT': 'Ricordare le tue scelte?',
  'ja-JP': '選択を保存しますか？',
  'ko-KR': '선택을 기억할까요?',
  'zh-CN': '记住你的选择？',
}

const PROMPT_DESCRIPTION_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Usa cookies',
  'en-US': 'Uses cookies',
  'es-ES': 'Usa cookies',
  'fr-FR': 'Utilise des cookies',
  'de-DE': 'Nutzt Cookies',
  'it-IT': 'Usa cookie',
  'ja-JP': 'Cookieを使用',
  'ko-KR': '쿠키 사용',
  'zh-CN': '使用 Cookie',
}

const PROMPT_SAVE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Salvar',
  'en-US': 'Save',
  'es-ES': 'Guardar',
  'fr-FR': 'Enregistrer',
  'de-DE': 'Speichern',
  'it-IT': 'Salva',
  'ja-JP': '保存',
  'ko-KR': '저장',
  'zh-CN': '保存',
}

const PROMPT_DISMISS_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Agora não',
  'en-US': 'Not now',
  'es-ES': 'Ahora no',
  'fr-FR': 'Pas maintenant',
  'de-DE': 'Nicht jetzt',
  'it-IT': 'Non ora',
  'ja-JP': '今はしない',
  'ko-KR': '나중에',
  'zh-CN': '暂不',
}

const PROMPT_SAVED_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Escolhas salvas',
  'en-US': 'Choices saved',
  'es-ES': 'Elecciones guardadas',
  'fr-FR': 'Choix enregistrés',
  'de-DE': 'Auswahl gespeichert',
  'it-IT': 'Scelte salvate',
  'ja-JP': '選択を保存しました',
  'ko-KR': '선택이 저장되었습니다',
  'zh-CN': '已保存你的选择',
}

const FONT_TITLE_TRANSLATIONS: Record<string, string> = {
  'pt-BR': 'Fonte personalizada',
  'en-US': 'Custom font',
  'es-ES': 'Fuente personalizada',
  'fr-FR': 'Police stylisée',
  'de-DE': 'Eigene Schriftart',
  'it-IT': 'Font personalizzato',
  'ja-JP': 'カスタムフォント',
  'ko-KR': '사용자 지정 글꼴',
  'zh-CN': '自定义字体',
}

interface ButtonColors {
  /** The button's fill. */
  background?: string
  /** The icon and the label. */
  icon?: string
  /** The outline. Without it, the standard soft gray one. */
  border?: string
  /** The fill under the pointer or keyboard focus, and while the menu is open. Without it, `background`, when set. */
  hover?: string
}

const props = defineProps<{
  /** Accessible label for the button and the menu. Without a value, uses the component's own translation based on the current locale. */
  label?: string
  /** Shows the active theme's and mode's names next to the icon on the button. */
  showLabel?: boolean
  /** Hides "Save changes" in the settings, for a site whose own cookie banner already records consent. */
  hideConsent?: boolean
  /**
   * The colors of the button that opens the menu, for each mode, as any CSS
   * color. Only the button: the menu stays neutral. Unset colors keep the
   * standard ones.
   */
  buttonColors?: { light?: ButtonColors, dark?: ButtonColors }
  /** With `color.lab`: the editor also offers "Copy configuration", the `color.themes` snippet, for who builds the site. */
  exportConfig?: boolean
}>()

const emit = defineEmits<{
  /**
   * The visitor's first change on this visit that won't be remembered, for
   * lack of consent (`color.requireConsent`). For a site with its own cookie
   * banner (usually with `hideConsent`), to bring that banner up.
   */
  'consent-needed': []
}>()

const { theme, themes, mode, modes, locale, persistence, scrollbar, cursor, font } = useJade()

// The light or dark mode in effect is all the switcher takes from the theme
// (see the rule in <style>). Applied once mounted, when the trigger fades in:
// the server can't know the visitor's system mode.
const darkMode = computed(() => visible.value && mode.value.value === 'dark')

// The project's colors for the button, over the neutral ones (see <style>).
// A property left `undefined` isn't set, so the standard color stays.
const buttonStyle = computed(() => {
  const colors = props.buttonColors?.[darkMode.value ? 'dark' : 'light']
  if (!colors) return undefined
  return {
    '--venix-switcher-button-bg': colors.background,
    '--venix-switcher-button-icon': colors.icon,
    '--venix-switcher-button-border': colors.border,
    '--venix-switcher-button-hover': colors.hover ?? colors.background,
    '--venix-switcher-button-open': colors.hover ?? colors.background,
    '--venix-switcher-button-open-border': colors.border,
  }
})

const resolvedLabel = computed(() => props.label ?? locale.translate(LABEL_TRANSLATIONS, 'Website color'))
const modeHeading = computed(() => locale.translate(MODE_HEADING_TRANSLATIONS, 'Mode'))
const themeHeading = computed(() => locale.translate(THEME_HEADING_TRANSLATIONS, 'Theme'))
const accessibilityEntryLabel = computed(() => locale.translate(ACCESSIBILITY_ENTRY_TRANSLATIONS, 'Accessibility themes'))
const accessibilityHeading = computed(() => locale.translate(ACCESSIBILITY_HEADING_TRANSLATIONS, 'Accessibility'))
const seasonalLabel = computed(() => locale.translate(SEASONAL_ENTRY_TRANSLATIONS, 'Seasonal themes'))
// The seasonal and the accessibility themes (the project's own too) are
// listed apart: a row of buttons for the first, a screen for the others.
// Both come from the theme list, so a new theme shows up by itself.
const accessibilityThemes = computed(() => themes.value.filter(item => item.accessibility))
const seasonalThemes = computed(() => themes.value.filter(item => item.seasonal && !item.accessibility))
const regularThemes = computed(() => themes.value.filter(item => !item.seasonal && !item.accessibility))
// The list of the screen in view. On the main one, a single list: "Automatic"
// and the built-in themes first, then the project's own.
const themeSections = computed(() => {
  if (view.value === 'accessibility') return [{ key: 'accessibility', heading: accessibilityEntryLabel.value, items: accessibilityThemes.value }]
  return [{ key: 'themes', heading: themeHeading.value, items: regularThemes.value }]
    .filter(section => section.items.length > 0)
})
const viewHeading = computed(() => {
  if (view.value === 'accessibility') return accessibilityHeading.value
  return resolvedLabel.value
})
// Each theme's own `primary`, in the mode in effect, for its name and icon:
// what the theme looks like before picking it, toned to stay legible on the
// menu. "Automatic", which has no colors of its own, stays neutral.
const themeColors = computed(() => {
  const styles: Record<string, Record<string, string>> = {}
  for (const item of themes.value) {
    const variants = theme.colors.groups[item.value]?.variants
    const id = variants?.[darkMode.value ? 'dark' : 'light'] ?? variants?.dark ?? variants?.light
    const color = switcherThemeColor(id ? theme.colors.themes[id]?.primary : undefined, darkMode.value)
    if (color) styles[item.value] = { '--venix-switcher-theme': color }
  }
  return styles
})
const triggerLabel = computed(() => [theme.data.value?.name, mode.data.value?.name].filter(Boolean).join(' · '))
// The button's name, for screen readers and its tooltip: the icon alone doesn't
// say what it opens. It has the text on the button too, when there is one: voice
// control looks for what is on the screen (WCAG 2.5.3).
const triggerName = computed(() => props.showLabel && triggerLabel.value
  ? `${resolvedLabel.value}: ${triggerLabel.value}`
  : resolvedLabel.value)

// Today's date, read after mounting: the server's date (and time zone) can
// differ from the visitor's, and the dates of a season relative to Easter
// depend on which year it is.
const today = ref<Date | null>(null)

// Each seasonal theme's running or next dates, e.g. "01/10 a 31/10", and
// whether they are running today.
const seasons = computed<Record<string, { label: string, running: boolean }>>(() => {
  if (!today.value) return {}
  const now = today.value

  let format: Intl.DateTimeFormat
  try {
    format = new Intl.DateTimeFormat(locale.current.value, { day: '2-digit', month: '2-digit' })
  }
  catch {
    format = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit' })
  }
  const template = locale.translate(SEASON_RANGE_TRANSLATIONS, '{start} – {end}')

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const result: Record<string, { label: string, running: boolean }> = {}
  for (const item of themes.value) {
    const group = theme.colors.groups[item.value]
    const dates = group && getSeasonDates(group, now, locale.current.value)
    if (!dates) continue
    result[item.value] = {
      label: template.replace('{start}', format.format(dates.start)).replace('{end}', format.format(dates.end)),
      running: dates.start <= startOfToday,
    }
  }
  return result
})

// A seasonal button's name and dates, for its tooltip and screen readers
const describeSeason = (item: { value: string, name: string }) =>
  [item.name, seasons.value[item.value]?.label].filter(Boolean).join(', ')

const inUse = (list: typeof themes.value) => list.find(item => item.value === theme.preference.value)
// Named under the seasonal buttons: the one in use, else the one in season
const shownSeason = computed(() => inUse(seasonalThemes.value)
  ?? seasonalThemes.value.find(item => seasons.value[item.value]?.running))
const accessibilityInUse = computed(() => inUse(accessibilityThemes.value))
const settingsHeading = computed(() => locale.translate(SETTINGS_HEADING_TRANSLATIONS, 'Settings'))
const backLabel = computed(() => locale.translate(BACK_TRANSLATIONS, 'Back'))

// The controls' own icons, in the format the themes' use.
const iconFormat = (useRuntimeConfig().public.venixJade?.iconFormat ?? 'svg') as ThemeIconFormat
const icons = {
  settings: resolveThemeIcon(SWITCHER_ICONS.settings, iconFormat),
  back: resolveThemeIcon(SWITCHER_ICONS.back, iconFormat),
  accessibility: resolveThemeIcon(SWITCHER_ICONS.accessibility, iconFormat),
  forward: resolveThemeIcon(SWITCHER_ICONS.forward, iconFormat),
  customize: resolveThemeIcon(SWITCHER_ICONS.customize, iconFormat),
}

// The pencil is there only with `color.lab` on
const labAvailable = !!useRuntimeConfig().public.venixJade?.lab
const labLabel = computed(() => locale.translate(CUSTOMIZE_TRANSLATIONS, 'Customize colors'))
const labOpen = ref(false)
const labRef = ref<HTMLElement | null>(null)

const promptTitle = computed(() => locale.translate(PROMPT_TITLE_TRANSLATIONS, 'Remember your choices?'))
const promptDescription = computed(() => locale.translate(PROMPT_DESCRIPTION_TRANSLATIONS, 'Uses cookies'))
const promptSaveLabel = computed(() => locale.translate(PROMPT_SAVE_TRANSLATIONS, 'Save'))
const promptDismissLabel = computed(() => locale.translate(PROMPT_DISMISS_TRANSLATIONS, 'Not now'))
const promptSavedLabel = computed(() => locale.translate(PROMPT_SAVED_TRANSLATIONS, 'Choices saved'))
const promptTextId = useId()

// Whether the visitor changed something on this visit that won't be
// remembered: consent is still missing. Kept in memory only — remembering
// "not now" anywhere would itself be storing something without consent.
const needsConsent = computed(() => persistence.required && !persistence.hasConsent.value)
const unsavedChange = ref(false)
const promptDismissed = ref(false)
const justSaved = ref(false)
let justSavedTimer: ReturnType<typeof setTimeout> | undefined
let consentNeededEmitted = false

const showSavePrompt = computed(() =>
  needsConsent.value && unsavedChange.value && !promptDismissed.value && !props.hideConsent && view.value !== 'settings',
)

const markChanged = () => {
  if (!needsConsent.value) return
  unsavedChange.value = true
  if (!consentNeededEmitted) {
    consentNeededEmitted = true
    emit('consent-needed')
  }
}

// Consent revoked on this visit (in the settings, or by the site's own
// banner) is a decision: no reminder after it.
watch(() => persistence.hasConsent.value, (granted, wasGranted) => {
  if (wasGranted && !granted) promptDismissed.value = true
})

// The reminder's buttons leave the DOM when it closes: focus moves to the
// selected theme first, or it would fall to <body> and close the menu (see
// handleFocusOut).
const focusSelected = async () => {
  menuRef.value?.focus()
  await nextTick()
  const items = getMenuItems()
  ;(items.find(el => el.getAttribute('aria-checked') === 'true') ?? items[0])?.focus()
}

const saveFromPrompt = () => {
  persistence.grant()
  justSaved.value = true
  announcement.value = promptSavedLabel.value
  clearTimeout(justSavedTimer)
  justSavedTimer = setTimeout(() => {
    justSaved.value = false
  }, 1800)
  void focusSelected()
}

// On a short screen the menu scrolls inside, and the reminder opens at its
// bottom, out of sight: scrolled to once it's open.
const revealPrompt = () => {
  updatePlacement()
  const menu = menuRef.value
  if (!menu || menu.scrollHeight <= menu.clientHeight) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  menu.scrollTo({ top: menu.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
}

const dismissPrompt = () => {
  promptDismissed.value = true
  void focusSelected()
}

interface SettingsOption {
  key: string
  icon: ResolvedThemeIcon | null
  title: string
  description?: string
  enabled: boolean
  toggle: () => void
}

// Only what applies to this site: "Save changes" when changes need consent
// to be saved (`color.requireConsent`), and the scrollbar/cursor/font when
// the project has them on. With none, the gear isn't shown.
const settingsOptions = computed(() => {
  const options: SettingsOption[] = []

  if (persistence.required && !props.hideConsent) {
    options.push({
      key: 'save',
      icon: resolveThemeIcon(SWITCHER_ICONS.save, iconFormat),
      title: locale.translate(SAVE_TITLE_TRANSLATIONS, 'Save changes'),
      description: locale.translate(SAVE_DESCRIPTION_TRANSLATIONS, 'Remember your choices next time you visit (uses cookies)'),
      enabled: persistence.hasConsent.value,
      toggle: () => persistence.hasConsent.value ? persistence.revoke() : persistence.grant(),
    })
  }

  if (scrollbar.available) {
    options.push({
      key: 'scrollbar',
      icon: resolveThemeIcon(SWITCHER_ICONS.scrollbar, iconFormat),
      title: locale.translate(SCROLLBAR_TITLE_TRANSLATIONS, 'Custom scrollbar'),
      enabled: scrollbar.enabled.value,
      toggle: () => scrollbar.set(!scrollbar.enabled.value),
    })
  }

  if (cursor.available && hasFinePointer.value) {
    options.push({
      key: 'cursor',
      icon: resolveThemeIcon(SWITCHER_ICONS.cursor, iconFormat),
      title: locale.translate(CURSOR_TITLE_TRANSLATIONS, 'Custom cursor'),
      enabled: cursor.enabled.value,
      toggle: () => cursor.set(!cursor.enabled.value),
    })
  }

  if (font.available) {
    options.push({
      key: 'font',
      icon: resolveThemeIcon(SWITCHER_ICONS.font, iconFormat),
      title: locale.translate(FONT_TITLE_TRANSLATIONS, 'Custom font'),
      enabled: font.enabled.value,
      toggle: () => font.set(!font.enabled.value),
    })
  }

  return options
})

// The theme used outside any season (e.g. Venix)
const baseTheme = getDefaultSelection(theme.colors).fallbackTheme

const open = ref(false)
type View = 'main' | 'settings' | 'accessibility'
const view = ref<View>('main')
const visible = ref(false)
const announcement = ref('')
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)
const placeAbove = ref(false)
const menuStyle = ref<Record<string, string>>({})

// Space kept between the menu and the edges of the screen, and between the
// menu and the button (the CSS's 0.5rem).
const SCREEN_MARGIN = 8
const MENU_GAP = 8

// Fits the open menu on screen, which matters on phones: below the button,
// or above when there's more room there (a button at the bottom of the
// screen); no taller than that room, scrolling inside instead; and shifted
// sideways if it would go past an edge (a button near the left).
const updatePlacement = () => {
  const trigger = triggerRef.value
  const menu = menuRef.value
  if (!trigger || !menu) return

  const button = trigger.getBoundingClientRect()
  const screenWidth = document.documentElement.clientWidth
  const below = window.innerHeight - button.bottom - MENU_GAP - SCREEN_MARGIN
  const above = button.top - MENU_GAP - SCREEN_MARGIN
  placeAbove.value = below < menu.scrollHeight && above > below

  // Layout sizes, not getBoundingClientRect(): those would include the
  // opening animation's scale.
  const width = Math.min(menu.offsetWidth, screenWidth - 2 * SCREEN_MARGIN)
  const left = button.right - width
  const shift = Math.min(Math.max(left, SCREEN_MARGIN), screenWidth - SCREEN_MARGIN - width) - left

  menuStyle.value = {
    maxHeight: `${Math.max(placeAbove.value ? above : below, 0)}px`,
    right: `${-shift}px`,
    // The opening animation grows from the button, wherever it ends up
    transformOrigin: `${Math.round(width - shift - button.width / 2)}px ${placeAbove.value ? '100%' : '0'}`,
  }
}

// The color editor takes the menu's place: it stays open while the visitor
// looks around the page, until closed.
const openEditor = () => {
  close()
  labOpen.value = true
}

const closeEditor = () => {
  labOpen.value = false
  // The pencil is in the closed menu: back to the button that opens it
  triggerRef.value?.focus()
}

const handleResize = () => {
  if (open.value) updatePlacement()
}

// The custom cursor means nothing on a touch-only device (phones): its
// switch is only offered with a mouse or trackpad around. Read after
// mounting, so the server render (which can't know) and hydration agree.
const hasFinePointer = ref(true)

// The button shows what's in effect: a seasonal or explicitly chosen theme's
// own icon, or — on the base theme — the mode's (sun, moon, light/dark).
const activeIcon = computed(() => {
  const effectiveTheme = theme.preference.value === 'system'
    ? theme.activeSeasonalTheme.value
    : theme.preference.value

  if (!effectiveTheme || effectiveTheme === baseTheme) return mode.data.value?.icon ?? null
  return themes.value.find(item => item.value === effectiveTheme)?.icon ?? null
})
// Changes on every theme switch to force Vue to recreate <JadeIcon> (instead
// of just updating props), restarting the new theme's icon CSS/SVG animation.
const activeIconKey = computed(() => `${theme.value.value}:${activeIcon.value?.format ?? ''}:${activeIcon.value?.value ?? ''}`)

// In document order: the header's button (settings/back) first.
const getMenuItems = (): HTMLElement[] => {
  return Array.from(rootRef.value?.querySelectorAll<HTMLElement>('.jade-theme-switcher__icon-button, .jade-theme-switcher__item, .jade-theme-switcher__season, .jade-theme-switcher__prompt-button, .jade-theme-switcher__credit') ?? [])
}

const focusItemAt = (index: number) => {
  const items = getMenuItems()
  if (items.length === 0) return
  items[(index + items.length) % items.length]?.focus()
}

const toggleOpen = async () => {
  open.value = !open.value
  if (!open.value) return

  view.value = 'main'
  await nextTick()
  updatePlacement()
  const items = getMenuItems()
  ;(items.find(el => el.getAttribute('aria-checked') === 'true') ?? items[0])?.focus()
}

// Settings: focus goes to the first option; a screen of themes: to the one in
// use (else the first); back: to the button that led there.
const showView = async (next: View) => {
  const previous = view.value
  // The clicked button leaves the DOM with its view: without moving focus to
  // the menu first, it would fall to <body> and close the menu (see
  // handleFocusOut).
  menuRef.value?.focus()
  view.value = next

  await nextTick()
  const items = getMenuItems()
  if (next === 'settings') items[1]?.focus()
  else if (next !== 'main') (items.find(el => el.getAttribute('aria-checked') === 'true') ?? items[1])?.focus()
  else if (previous !== 'settings') rootRef.value?.querySelector<HTMLButtonElement>(`.jade-theme-switcher__item--${previous}`)?.focus()
  // Back to the button that led there, next to the title
  else rootRef.value?.querySelector<HTMLButtonElement>('.jade-theme-switcher__heading + .jade-theme-switcher__icon-button')?.focus()
}

const close = (options: { restoreFocus?: boolean } = {}) => {
  if (!open.value) return
  open.value = false
  if (options.restoreFocus) triggerRef.value?.focus()
}

// The settings' switches, besides "Save changes" itself, are choices to
// remember too.
const toggleOption = (option: SettingsOption) => {
  option.toggle()
  if (option.key !== 'save') markChanged()
}

const selectTheme = (value: string) => {
  const selected = themes.value.find(item => item.value === value)
  if (value !== theme.preference.value) markChanged()
  theme.set(value)

  const template = locale.translate(CHANGED_ANNOUNCEMENT_TRANSLATIONS, 'Website color changed to {theme}')
  announcement.value = template.replace('{theme}', selected?.name ?? value)
}

// Like selectTheme, keeps the menu open: picking the mode and then the theme
// (or vice versa) is the common flow. Only the button, a click outside or Esc
// close it.
const selectMode = (value: ThemeModePreference) => {
  const selected = modes.value.find(item => item.value === value)
  if (value !== mode.preference.value) markChanged()
  mode.set(value)

  const template = locale.translate(MODE_CHANGED_ANNOUNCEMENT_TRANSLATIONS, 'Mode changed to {mode}')
  announcement.value = template.replace('{mode}', selected?.name ?? value)
}

const handleMenuKeydown = (event: KeyboardEvent) => {
  const items = getMenuItems()
  const currentIndex = items.findIndex(el => el === document.activeElement)

  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowRight':
      event.preventDefault()
      focusItemAt(currentIndex + 1)
      break
    case 'ArrowUp':
    case 'ArrowLeft':
      event.preventDefault()
      focusItemAt(currentIndex - 1)
      break
    case 'Home':
      event.preventDefault()
      focusItemAt(0)
      break
    case 'End':
      event.preventDefault()
      focusItemAt(items.length - 1)
      break
  }
}

const handleFocusOut = (event: FocusEvent) => {
  const nextTarget = event.relatedTarget as Node | null
  if (!nextTarget || !rootRef.value?.contains(nextTarget)) close()
}

const isInside = (rect: DOMRect, event: MouseEvent): boolean =>
  event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom

// While a theme switch animates (View Transitions), the browser sends every
// press and click to <html> instead of what's under the pointer. Over the
// open menu, that would read as a click outside and lose the option picked
// in quick succession, so these find it by position instead.
const isTransitionHitOnMenu = (event: MouseEvent): boolean =>
  event.target === document.documentElement
  && [open.value ? menuRef.value : null, labRef.value?.firstElementChild].some(el => !!el && isInside(el.getBoundingClientRect(), event))

// Keeps focus where it is: moving to <body> would close the menu (see
// handleFocusOut).
const handleMouseDown = (event: MouseEvent) => {
  if (isTransitionHitOnMenu(event)) event.preventDefault()
}

// Closes on a press outside — at `pointerdown`, not `click`: iOS Safari
// doesn't send `click` for a tap on something that isn't clickable (most of
// the page), so a tap outside would never close it. By the path the event
// took, not `contains(target)`, so a target that's left the DOM since still
// counts as inside.
const handlePointerDown = (event: PointerEvent) => {
  if (isTransitionHitOnMenu(event)) return
  if (!rootRef.value || !event.composedPath().includes(rootRef.value)) close()
}

const handleClick = (event: MouseEvent) => {
  if (!isTransitionHitOnMenu(event)) return
  // The drawer lies over the page: its controls come first
  const drawer = labRef.value?.firstElementChild
  const inLab = !!drawer && isInside(drawer.getBoundingClientRect(), event)
  const controls: HTMLElement[] = inLab ? Array.from(labRef.value!.querySelectorAll<HTMLElement>('[data-lab-control]')) : getMenuItems()
  const control = controls.find(el => isInside(el.getBoundingClientRect(), event))
  control?.focus()
  control?.click()
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return
  // The menu first, then the color editor
  if (open.value) close({ restoreFocus: true })
  else if (labOpen.value) closeEditor()
}

onMounted(() => {
  // Double rAF: makes sure the browser paints the initial state (opacity: 0)
  // before triggering the transition to opacity: 1.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      visible.value = true
    })
  })

  hasFinePointer.value = window.matchMedia('(any-pointer: fine)').matches
  today.value = new Date()

  document.addEventListener('pointerdown', handlePointerDown)
  document.addEventListener('mousedown', handleMouseDown, true)
  document.addEventListener('click', handleClick)
  document.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  clearTimeout(justSavedTimer)
  document.removeEventListener('pointerdown', handlePointerDown)
  document.removeEventListener('mousedown', handleMouseDown, true)
  document.removeEventListener('click', handleClick)
  document.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', handleResize)
})
</script>

<style>
/* ===========================================================================
   REGRA DO PROJETO: ESTE SELETOR NÃO TEM COR. NÃO MUDE.
   PROJECT RULE: THE SWITCHER HAS NO COLOR. DO NOT CHANGE THIS.

   It is how a visitor gets out of a theme they can't read, so it has to stay
   legible whatever colors the project picked.

   - Black, white and grays only. Never a theme color: no `--color-*`, no
     `--jade-*` (tokens, bold scope), no `--v-theme-*`, no `inherit` from the
     page around it. Not even on token themes.
   - The only thing it follows is the light or dark mode in effect (the
     `--dark` class), never the `color-scheme` of whatever it sits in.
   - Text at 4.5:1 or more (WCAG AA) on every background it can sit on, in both
     modes; the outlines and the switches at 3:1 or more. Soft grays, not pure
     black on white: that reads as the system's high contrast mode. Except the
     outline of the button that opens the menu, soft so it doesn't stand out on
     the site (its icon carries the contrast); at 3:1 again when the system
     asks for more contrast.
   - No faded text: `opacity` is only 0 or 1.
   - A new style takes its colors from the `--venix-switcher-*` variables below.
   - One exception: the `buttonColors` prop lets a project pick the colors of
     the button that opens the menu. Without it the button is neutral too.
   - One more: in the menu, each theme's name and icon take that theme's
     `primary`, toned until it reads at AA (`switcher-color.ts`). The seasonal
     themes' buttons have a faint tint of that tone behind the icon. Other
     backgrounds, outlines, the selection and everything else stay neutral.
   - Under the system's contrast themes (`forced-colors`), only the system's
     text and background colors, at the end of this style.
   - The color editor (`ThemeLabPanel.vue`) follows the same rule; only its
     color fields show the colors being edited.

   `test/unit/switcher-neutral.test.ts` fails when any of this is broken.
   =========================================================================== */
.jade-theme-switcher {
  position: relative;
  display: inline-block;
  color-scheme: light;
  --venix-switcher-bg: #ffffff;
  --venix-switcher-text: #222222;
  --venix-switcher-text-soft: #5c5c5c;
  --venix-switcher-hover: #f2f2f2;
  --venix-switcher-active: #e8e8e8;
  --venix-switcher-border: #8a8a8a;
  --venix-switcher-separator: #e4e4e4;
  --venix-switcher-button-outline: #d6d6d6;
  --venix-switcher-switch-off: #8a8a8a;
  --venix-switcher-knob-off: #ffffff;
  --venix-switcher-shadow: rgba(0, 0, 0, 0.12);
}

.jade-theme-switcher--dark {
  color-scheme: dark;
  --venix-switcher-bg: #1f1f1f;
  --venix-switcher-text: #ededed;
  --venix-switcher-text-soft: #b0b0b0;
  --venix-switcher-hover: #2b2b2b;
  --venix-switcher-active: #363636;
  --venix-switcher-border: #757575;
  --venix-switcher-separator: #363636;
  --venix-switcher-button-outline: #404040;
  --venix-switcher-switch-off: #757575;
  --venix-switcher-shadow: rgba(0, 0, 0, 0.25);
}

/* Not left to the site: with `content-box`, the menu's padding and border
   would go past the height it's given to fit the screen, and the full-width
   options would overflow it. */
.jade-theme-switcher,
.jade-theme-switcher *,
.jade-theme-switcher *::before,
.jade-theme-switcher *::after {
  box-sizing: border-box;
}

.jade-theme-switcher__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.jade-theme-switcher__trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  /* What `buttonColors` sets, inline, over these. */
  --venix-switcher-button-bg: var(--venix-switcher-bg);
  --venix-switcher-button-icon: var(--venix-switcher-text);
  --venix-switcher-button-border: var(--venix-switcher-button-outline);
  --venix-switcher-button-hover: var(--venix-switcher-hover);
  --venix-switcher-button-open: var(--venix-switcher-active);
  --venix-switcher-button-open-border: var(--venix-switcher-border);
  /* Its own background and outline: it may sit on any color of the page. */
  border: 1px solid var(--venix-switcher-button-border);
  border-radius: 999px;
  background: var(--venix-switcher-button-bg);
  color: var(--venix-switcher-button-icon);
  cursor: pointer;
  font-size: 1.25rem;
  line-height: 1;
  opacity: 0;
  transition: opacity 0.3s ease, background-color 0.2s ease, border-color 0.2s ease;
}

.jade-theme-switcher__trigger--visible {
  opacity: 1;
}

@media (prefers-contrast: more) {
  .jade-theme-switcher__trigger {
    --venix-switcher-button-border: var(--venix-switcher-border);
  }
}

.jade-theme-switcher__trigger:focus-visible {
  background: var(--venix-switcher-button-hover);
  outline: 2px solid var(--venix-switcher-text);
  outline-offset: 2px;
  /* On both sides of the ring: the button may sit on a color as dark (or as
     light) as the ring itself, where it would vanish */
  box-shadow: 0 0 0 6px var(--venix-switcher-bg);
}

/* Hover only where there is one: on a touch screen, `:hover` sticks to the
   last thing tapped and would look selected. Same for the menu below. */
@media (hover: hover) {
  .jade-theme-switcher__trigger:hover {
    background: var(--venix-switcher-button-hover);
  }
}

/* The menu is open: like what is selected in it. Wins over hover and focus. */
.jade-theme-switcher__trigger.jade-theme-switcher__trigger--open {
  background: var(--venix-switcher-button-open);
  border-color: var(--venix-switcher-button-open-border);
}

/* Touch screens: 44px for a finger, from 38px. Not `min-width`/`min-height`:
   those would win over the size a site gives the button. */
@media (pointer: coarse) {
  .jade-theme-switcher__trigger {
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
  }

  .jade-theme-switcher__trigger--labeled {
    width: auto;
  }
}

.jade-theme-switcher__trigger-label {
  font-size: 0.875rem;
}

.jade-theme-switcher__menu {
  position: absolute;
  top: calc(100% + 0.5rem);
  right: 0;
  z-index: 50;
  /* Fits the settings' one-line titles too, so the menu keeps its width when
     switching views; never wider than the screen. */
  min-width: min(16rem, calc(100vw - 1rem));
  max-width: calc(100vw - 1rem);
  /* `max-height` comes from updatePlacement(): what doesn't fit on a small
     screen scrolls inside the menu, without scrolling the page behind it. */
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--venix-switcher-border) transparent;
  margin: 0;
  padding: 0.375rem;
  border-radius: 0.75rem;
  /* Set here so the layout doesn't depend on the page around the switcher
     (e.g. a centered header vs. a left-aligned toolbar). */
  text-align: left;
  --venix-switcher-icon-button: 1.75rem;
  background: var(--venix-switcher-bg);
  border: 1px solid var(--venix-switcher-border);
  box-shadow: 0 8px 24px var(--venix-switcher-shadow);
  transform-origin: top right;
}

/* The color editor (`color.lab`), teleported to <body>: only its colors come
   from here, so the wrapper takes no box */
.jade-theme-switcher--drawer {
  display: contents;
}

.jade-theme-switcher-lab-enter-active {
  transition: transform 0.22s cubic-bezier(0, 0, 0.2, 1);
}

.jade-theme-switcher-lab-enter-from {
  transform: translateX(100%);
}

/* Opening upward, when there's more room above the button. */
.jade-theme-switcher__menu--above {
  top: auto;
  bottom: calc(100% + 0.5rem);
}

/* Touch: no gray flash on tap, and no wait for a possible double-tap zoom. */
.jade-theme-switcher__trigger,
.jade-theme-switcher__icon-button,
.jade-theme-switcher__item,
.jade-theme-switcher__season,
.jade-theme-switcher__prompt-button {
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}

/* Focusable (tabindex="-1") only so a click on a heading, separator or the
   padding keeps focus inside and doesn't close the menu; never shown. */
.jade-theme-switcher__menu:focus {
  outline: none;
}

/* Opening: grows from ~30% of its size, anchored at the button's corner (top
   right), fast at first and settling at the end — like Vuetify's menus.
   Closing: just fades out. */
.jade-theme-switcher-menu-enter-active {
  transition:
    transform 0.22s cubic-bezier(0, 0, 0.2, 1),
    opacity 0.12s ease-out;
}

.jade-theme-switcher-menu-leave-active {
  transition: opacity 0.2s ease-in;
}

.jade-theme-switcher-menu-enter-from {
  transform: scale(0.3);
  opacity: 0;
}

.jade-theme-switcher-menu-leave-to {
  opacity: 0;
}

/* Switching between the main view and the settings: the new one slides in a
   little from the side it comes from. */
.jade-theme-switcher__view {
  animation: jade-theme-switcher-view-in 0.18s cubic-bezier(0, 0, 0.2, 1);
  --venix-switcher-view-from: -0.5rem;
}

.jade-theme-switcher__view--settings,
.jade-theme-switcher__view--accessibility {
  --venix-switcher-view-from: 0.5rem;
}

@keyframes jade-theme-switcher-view-in {
  from {
    opacity: 0;
    transform: translateX(var(--venix-switcher-view-from));
  }
}

@media (prefers-reduced-motion: reduce) {
  .jade-theme-switcher-menu-enter-active,
  .jade-theme-switcher-menu-leave-active,
  .jade-theme-switcher-lab-enter-active {
    transition: none;
  }

  .jade-theme-switcher__view {
    animation: none;
  }
}

/* Title centered between two equal columns: the back button on the left, the
   settings button on the right. */
.jade-theme-switcher__header {
  display: grid;
  grid-template-columns: var(--venix-switcher-icon-button) 1fr var(--venix-switcher-icon-button);
  align-items: center;
  gap: 0.25rem;
}

.jade-theme-switcher__header .jade-theme-switcher__heading {
  grid-column: 2;
  grid-row: 1;
}

.jade-theme-switcher__heading + .jade-theme-switcher__icon-button {
  grid-column: 3;
}

.jade-theme-switcher__icon-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--venix-switcher-icon-button);
  height: var(--venix-switcher-icon-button);
  padding: 0;
  border: none;
  border-radius: 0.5rem;
  background: var(--venix-switcher-hover);
  /* Soft outline, inside the button's size */
  box-shadow: inset 0 0 0 1px var(--venix-switcher-separator);
  color: var(--venix-switcher-text);
  font-size: 1rem;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.jade-theme-switcher__icon-button:focus-visible {
  background: var(--venix-switcher-hover);
  outline: 2px solid var(--venix-switcher-text);
  outline-offset: -2px;
}

@media (hover: hover) {
  .jade-theme-switcher__icon-button:hover {
    background: var(--venix-switcher-active);
  }
}

.jade-theme-switcher__heading {
  padding: 0.375rem 0.625rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--venix-switcher-text);
  text-align: center;
}

.jade-theme-switcher__subheading {
  padding: 0.25rem 0.625rem;
  font-size: 0.6875rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--venix-switcher-text);
  text-align: center;
}

.jade-theme-switcher__modes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.25rem;
}

.jade-theme-switcher__separator {
  height: 1px;
  margin: 0.375rem 0.25rem;
  background: var(--venix-switcher-separator);
}

.jade-theme-switcher__item {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  width: 100%;
  padding: 0.5rem 0.625rem;
  border: none;
  border-radius: 0.5rem;
  background: transparent;
  color: var(--venix-switcher-text-soft);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.jade-theme-switcher__item--mode {
  flex-direction: column;
  justify-content: center;
  gap: 0.25rem;
  padding: 0.5rem 0.25rem;
  font-size: 0.75rem;
  text-align: center;
}

.jade-theme-switcher__item--mode .jade-theme-switcher__item-icon {
  font-size: 1.125rem;
}

.jade-theme-switcher__item:focus-visible {
  background: var(--venix-switcher-hover);
  color: var(--venix-switcher-text);
  outline: 2px solid var(--venix-switcher-text);
  outline-offset: -2px;
}

@media (hover: hover) {
  .jade-theme-switcher__item:hover {
    background: var(--venix-switcher-hover);
    color: var(--venix-switcher-text);
  }
}

/* The list of themes is what grows with a project: its rows are tighter than
   the other items. Before the touch rule, which still wins on a touch
   screen. */
.jade-theme-switcher__item--theme {
  padding-block: 0.3125rem;
}

/* Touch screens: bigger targets for a finger (about 40px tall, from 36px),
   and a header button you can actually hit (40px, from 28px). */
@media (pointer: coarse) {
  .jade-theme-switcher__menu {
    --venix-switcher-icon-button: 2.5rem;
  }

  .jade-theme-switcher__item {
    padding-block: 0.625rem;
  }
}

.jade-theme-switcher__item--theme {
  /* Set inline to the theme's own color; without one, the item's text color */
  --venix-switcher-theme: currentColor;
}

.jade-theme-switcher__item-name,
.jade-theme-switcher__item--theme .jade-theme-switcher__item-icon,
.jade-theme-switcher__season-icon {
  color: var(--venix-switcher-theme);
}

/* The entry to another screen looks like the button it is: a faint gray
   with a soft outline and a title in the full text color. Before the selected rule, which still wins. */
.jade-theme-switcher__item--section {
  background: var(--venix-switcher-hover);
  box-shadow: inset 0 0 0 1px var(--venix-switcher-separator);
  color: var(--venix-switcher-text);
  font-weight: 600;
}

/* A step darker (lighter in dark mode) than the resting gray */
@media (hover: hover) {
  .jade-theme-switcher__item--section:hover {
    background: var(--venix-switcher-active);
  }
}

/* Outlined too: the gray alone is too faint to tell what is selected. */
.jade-theme-switcher__item--active {
  background: var(--venix-switcher-active);
  box-shadow: inset 0 0 0 1px var(--venix-switcher-border);
  color: var(--venix-switcher-text);
  font-weight: 600;
}

.jade-theme-switcher__item-icon {
  flex-shrink: 0;
}

/* The way to a screen of themes: the arrow at the end of the row, and under
   its title the theme in use */
.jade-theme-switcher__item-detail {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.3;
}

/* The entry is centered between the icon and the arrow */
.jade-theme-switcher__item--section .jade-theme-switcher__item-text {
  text-align: center;
}

.jade-theme-switcher__item-forward {
  flex-shrink: 0;
  margin-left: auto;
}

/* The seasonal themes: one button each, its icon in the theme's color (the
   same AA tone as the names) on a faint tint of it. As many columns as fit, so
   a project's own seasons line up too, on more rows if they have to. */
.jade-theme-switcher__seasons {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(2.25rem, 1fr));
  gap: 0.375rem;
  padding: 0.125rem 0.25rem;
}

.jade-theme-switcher__season {
  /* Set inline to the theme's own color; without one, the button's text color */
  --venix-switcher-theme: currentColor;
  /* How much of that color goes into the menu's background: a faint fill,
     a little stronger under the pointer and when selected */
  --venix-switcher-tint-strength: 12%;
  --venix-switcher-theme-tint: color-mix(in srgb, var(--venix-switcher-theme) var(--venix-switcher-tint-strength), var(--venix-switcher-bg));
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2.25rem;
  padding: 0;
  border: none;
  border-radius: 0.5rem;
  background: var(--venix-switcher-theme-tint);
  color: var(--venix-switcher-text);
  font: inherit;
  font-size: 1.125rem;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.jade-theme-switcher__season:focus-visible {
  outline: 2px solid var(--venix-switcher-text);
  outline-offset: -2px;
}

@media (hover: hover) {
  .jade-theme-switcher__season:hover {
    --venix-switcher-tint-strength: 20%;
  }
}

/* Selected: a stronger fill, and the neutral outline of the list of themes.
   Stronger than the hover rule, which it wins. */
.jade-theme-switcher__season.jade-theme-switcher__season--active {
  --venix-switcher-tint-strength: 24%;
  box-shadow: inset 0 0 0 2px var(--venix-switcher-border);
}

@media (pointer: coarse) {
  .jade-theme-switcher__season {
    height: 2.75rem;
  }
}

/* The name and dates of the one in use or in season, laid out as a row of
   themes: the name on the left, the dates on the right. A long name wraps; the
   dates don't. */
.jade-theme-switcher__season-caption {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.625rem;
  padding: 0.625rem 0.625rem 0.25rem;
  /* For a name with no color of its own: never the page's */
  color: var(--venix-switcher-text);
  line-height: 1.4;
}

.jade-theme-switcher__season-name {
  font-weight: 600;
}

.jade-theme-switcher__item-season {
  color: var(--venix-switcher-text-soft);
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.jade-theme-switcher__item--on {
  color: var(--venix-switcher-text);
}

.jade-theme-switcher__item-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
}

/* One line, always: the menu widens to fit instead. */
.jade-theme-switcher__item-title {
  white-space: nowrap;
}

/* At most two lines. */
.jade-theme-switcher__item-description {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: var(--venix-switcher-text-soft);
  font-size: 0.6875rem;
  line-height: 1.3;
}

.jade-theme-switcher__switch {
  position: relative;
  flex-shrink: 0;
  width: 1.75rem;
  height: 1rem;
  border-radius: 999px;
  background: var(--venix-switcher-switch-off);
  transition: background-color 0.15s ease;
}

.jade-theme-switcher__switch::after {
  content: "";
  position: absolute;
  top: 0.125rem;
  left: 0.125rem;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  background: var(--venix-switcher-knob-off);
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.jade-theme-switcher__item--on .jade-theme-switcher__switch {
  background: var(--venix-switcher-text);
}

.jade-theme-switcher__item--on .jade-theme-switcher__switch::after {
  background: var(--venix-switcher-bg);
  transform: translateX(0.75rem);
}

/* The save reminder: opens up from nothing below the themes (the rows of a
   grid going from 0fr to 1fr, so it eases to its real height). */
.jade-theme-switcher__prompt {
  display: grid;
  grid-template-rows: 1fr;
}

.jade-theme-switcher__prompt-inner {
  min-height: 0;
  overflow: hidden;
}

.jade-theme-switcher-prompt-enter-active,
.jade-theme-switcher-prompt-leave-active {
  transition:
    grid-template-rows 0.22s cubic-bezier(0, 0, 0.2, 1),
    opacity 0.18s ease;
}

.jade-theme-switcher-prompt-enter-from,
.jade-theme-switcher-prompt-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}

.jade-theme-switcher__prompt-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.25rem 0.25rem 0.125rem 0.625rem;
  color: var(--venix-switcher-text);
  font-size: 0.75rem;
  line-height: 1.25;
}

.jade-theme-switcher__prompt-row--saved {
  justify-content: center;
  min-height: 2rem;
  padding-inline: 0.625rem;
  animation: jade-theme-switcher-view-in 0.18s cubic-bezier(0, 0, 0.2, 1);
  --venix-switcher-view-from: 0;
}

/* Wraps rather than widen the menu while it's open. */
.jade-theme-switcher__prompt-title {
  font-weight: 600;
}

.jade-theme-switcher__prompt-button {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--venix-switcher-icon-button);
  padding: 0 0.625rem;
  border: none;
  border-radius: 0.5rem;
  font: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

/* "Save" in the switches' "on" colors, so it reads as the action. */
.jade-theme-switcher__prompt-button--save {
  background: var(--venix-switcher-text);
  color: var(--venix-switcher-bg);
}

.jade-theme-switcher__prompt-button--dismiss {
  width: var(--venix-switcher-icon-button);
  padding: 0;
  background: transparent;
  color: var(--venix-switcher-text);
  font-size: 1.125rem;
  font-weight: 400;
}

.jade-theme-switcher__prompt-button--save:focus-visible {
  outline: 2px solid var(--venix-switcher-text);
  outline-offset: 2px;
}

.jade-theme-switcher__prompt-button--dismiss:focus-visible {
  background: var(--venix-switcher-hover);
  color: var(--venix-switcher-text);
  outline: 2px solid var(--venix-switcher-text);
  outline-offset: -2px;
}

@media (hover: hover) {
  .jade-theme-switcher__prompt-button--save:hover {
    text-decoration: underline;
  }

  .jade-theme-switcher__prompt-button--dismiss:hover {
    background: var(--venix-switcher-hover);
    color: var(--venix-switcher-text);
  }
}

@media (prefers-reduced-motion: reduce) {
  .jade-theme-switcher-prompt-enter-active,
  .jade-theme-switcher-prompt-leave-active {
    transition: none;
  }

  .jade-theme-switcher__prompt-row--saved {
    animation: none;
  }
}

/* Credit to the module: tiny and a step softer, only noticeable when looked for. */
.jade-theme-switcher__credit {
  display: block;
  margin-top: 0.25rem;
  padding: 0.125rem 0.25rem;
  color: var(--venix-switcher-text-soft);
  font-size: 0.625rem;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
}

.jade-theme-switcher__credit:hover,
.jade-theme-switcher__credit:focus-visible {
  color: var(--venix-switcher-text);
  text-decoration: underline;
}

@media (prefers-reduced-motion: reduce) {
  .jade-theme-switcher__switch,
  .jade-theme-switcher__switch::after {
    transition: none;
  }
}

/* The system's contrast themes (Windows): the browser drops backgrounds and
   shadows there, and with them the switches and what is selected. The switcher
   paints itself instead, with the system's own two colors: the text's and the
   background's. The color editor takes them from here too. */
@media (forced-colors: active) {
  .jade-theme-switcher,
  .jade-theme-switcher--dark {
    forced-color-adjust: none;
    --venix-switcher-bg: Canvas;
    --venix-switcher-text: CanvasText;
    --venix-switcher-text-soft: CanvasText;
    --venix-switcher-hover: Canvas;
    --venix-switcher-active: Canvas;
    --venix-switcher-border: CanvasText;
    --venix-switcher-separator: CanvasText;
    --venix-switcher-button-outline: CanvasText;
    --venix-switcher-switch-off: Canvas;
    --venix-switcher-knob-off: CanvasText;
    --venix-switcher-shadow: transparent;
  }

  /* Over `buttonColors`, set inline: the system's request comes first */
  .jade-theme-switcher__trigger {
    --venix-switcher-button-bg: var(--venix-switcher-bg) !important;
    --venix-switcher-button-icon: var(--venix-switcher-text) !important;
    --venix-switcher-button-border: var(--venix-switcher-border) !important;
    --venix-switcher-button-hover: var(--venix-switcher-bg) !important;
    --venix-switcher-button-open: var(--venix-switcher-text) !important;
    --venix-switcher-button-open-border: var(--venix-switcher-border) !important;
  }

  /* Open: the two colors swapped, like what is selected */
  .jade-theme-switcher__trigger.jade-theme-switcher__trigger--open {
    --venix-switcher-button-icon: var(--venix-switcher-bg) !important;
  }

  /* Over each theme's own color, also inline */
  .jade-theme-switcher__item,
  .jade-theme-switcher__season,
  .jade-theme-switcher__season-name {
    --venix-switcher-theme: currentColor !important;
  }

  .jade-theme-switcher__season {
    background: var(--venix-switcher-bg);
    box-shadow: inset 0 0 0 1px var(--venix-switcher-border);
  }

  /* Selected: the two colors swapped, under the pointer too */
  .jade-theme-switcher__item.jade-theme-switcher__item--active,
  .jade-theme-switcher__season.jade-theme-switcher__season--active {
    background: var(--venix-switcher-text);
    color: var(--venix-switcher-bg);
  }

  .jade-theme-switcher__item--active:focus-visible,
  .jade-theme-switcher__season--active:focus-visible {
    outline-color: var(--venix-switcher-bg);
    outline-offset: -4px;
  }

  .jade-theme-switcher__switch {
    box-shadow: inset 0 0 0 1px var(--venix-switcher-border);
  }
}
</style>
