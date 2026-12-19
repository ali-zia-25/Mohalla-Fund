import {chromium} from 'playwright'
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
const context=await browser.newContext()
const page=await context.newPage()
try{
await page.route('**/*.tile.openstreetmap.org/**',route=>route.abort())
await page.goto('http://127.0.0.1:5173/explore')
await page.getByText(/Map tiles could not be loaded/).waitFor({timeout:15000})
await page.getByText('Damaged road near community park').waitFor()
await page.getByRole('button',{name:'Retry map'}).click()
await page.getByText(/Map tiles could not be loaded/).waitFor({timeout:15000})
await page.goto('http://127.0.0.1:5173/login')
await page.getByRole('button',{name:/Ayesha Khan/}).click()
await page.goto('http://127.0.0.1:5173/report')
await page.getByLabel('Latitude').fill('31.48')
await page.getByLabel('Longitude').fill('74.32')
console.log('PASS tile failure, issue list, retry, and manual coordinates')
}catch(e){console.error('FAIL',e.message);process.exitCode=1}finally{await browser.close()}
