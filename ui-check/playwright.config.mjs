import {defineConfig} from '@playwright/test'
const profiles=[
  [320,740,'no-preference'],
  [390,844,'no-preference'],
  [768,1024,'no-preference'],
  [1440,960,'no-preference'],
  [390,844,'reduce']
]
export default defineConfig({
  workers:2,retries:0,timeout:60000,
  use:{browserName:'chromium',channel:process.env.UI_BROWSER || undefined,locale:'ru-RU',trace:'retain-on-failure'},
  projects:[...profiles.map(([width,height,reducedMotion])=>({
    testMatch:'**/examples.spec.mjs',name:width+(reducedMotion==='reduce'?'-reduce':''),
    use:{viewport:{width,height},reducedMotion}
  })),{name:'breakpoints',testMatch:'**/boundaries.spec.mjs'},
  {name:'motion',testMatch:'**/motion.spec.mjs',use:{viewport:{width:390,height:844},reducedMotion:'no-preference'}}]
})
