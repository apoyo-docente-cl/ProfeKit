import asyncio,re
from pathlib import Path
from playwright.async_api import async_playwright
DIST=Path('/mnt/data/DocenteKit_Produccion_v2/dist')
def inline_for_test(doc):
 def fix_script(m):
  attr=m.group(1); name=m.group(2)
  if not name.startswith('/assets/'):return m.group(0)
  file=DIST/name.lstrip('/')
  if not file.exists():return ''
  text=file.read_text('utf-8').replace('</script>','<\\/script>')
  typ='type="module"' if 'type="module"' in attr else ''
  return '<script '+typ+'>'+text+'</script>'
 doc=re.sub(r'<script([^>]*)\s+src="([^"]+)"[^>]*><\/script>',fix_script,doc)
 def fix_css(m):
  filename=DIST/m.group(1).lstrip('/')
  return '<style>'+filename.read_text('utf-8')+'</style>' if filename.exists() else ''
 doc=re.sub(r'<link\s+rel="stylesheet"\s+href="([^"]+)"[^>]*>',fix_css,doc)
 return doc
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage'])
  page=await b.new_page(viewport={'width':1200,'height':900})
  errors=[]; page.on('pageerror',lambda e: errors.append(str(e)))
  s=inline_for_test((DIST/'salagrama'/'index.html').read_text('utf-8'))
  await page.set_content(s,wait_until='domcontentloaded')
  await page.wait_for_timeout(700)
  print('App:',await page.evaluate('Boolean(window.App)'), 'elements:',await page.locator('#app').evaluate('(e)=>e.children.length'))
  await page.evaluate('window.App.dismissWelcome("close"); window.App.setTab("lista")')
  print('list buttons:',await page.locator('[data-dk-click]').count())
  add=page.locator('#newStudentName')
  await add.fill('Estudiante de prueba')
  await add.press('Enter')
  await page.wait_for_timeout(350)
  print('student count:',await page.evaluate('window.App.state.students.length'))
  await page.locator('button[data-dk-click="App.setTab(\'salagrama\')"]').first.click()
  await page.wait_for_timeout(350)
  print('tab:',await page.evaluate('window.App.state.activeTab||window.App.state.currentTab||window.App.state.tab'))
  print('errors:',errors[:8]);await b.close()
asyncio.run(main())
