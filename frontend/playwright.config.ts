import {defineConfig} from '@playwright/test';
import {getTestSettings} from './testSupport';
export default defineConfig({testDir:'./tests',outputDir:'./test-results/runs',use:{baseURL:getTestSettings().baseURL,viewport:{width:1440,height:1000},trace:'off',video:'off',screenshot:'off'},workers:1,reporter:[['list'],['html',{outputFolder:'playwright-report',open:'never'}]]});
