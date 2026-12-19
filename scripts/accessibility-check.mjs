import {chromium} from 'playwright'
import AxeBuilder from '@axe-core/playwright'
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
const pages=[['landing','/',null],['login','/login',null],['register','/register',null],['resident','/app','ayesha'],['report','/report','ayesha'],['map','/map','ayesha'],['captain','/app','sara'],['vendor','/app','vendor'],['guardian','/app','admin']]
for(const [name,path,user] of pages){const context=await browser.newContext({viewport:{width:1440,height:900}});const page=await context.newPage();await page.goto('http://127.0.0.1:5173/login');await page.evaluate(user=>{localStorage.clear();if(user)localStorage.setItem('mf.user',JSON.stringify(user))},user);await page.goto('http://127.0.0.1:5173'+path);await page.waitForTimeout(500);await page.screenshot({path:'screenshots/'+name+'.png',fullPage:true});const report=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();console.log(name+': '+report.violations.map(v=>v.id+'('+v.nodes.length+')').join(', '));await context.close()}
await browser.close()
