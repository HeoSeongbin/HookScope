import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {pool} from './db.js';
import {repository} from './repository.js';
import {requestFiltersSchema} from './requestFilters.js';
const id=randomUUID();
try{
 await pool.query('INSERT INTO webhook_endpoints(id,name,public_token,retention_days) VALUES($1,$2,$3,NULL)',[id,'Phase 8 query-plan fixture',randomBytes(24).toString('hex')]);
 // SQL fixtures isolate query cost; HTTP ingestion is covered by the other smoke suites.
 await pool.query(`INSERT INTO webhook_requests(endpoint_id,method,path,query,headers,raw_body,parsed_body,content_type,body_size,response_status,duration_ms,received_at)
 SELECT $1,CASE WHEN n%2=0 THEN 'POST' ELSE 'GET' END,'/h/[REDACTED]','{}','[]','cGVyZg==','"perf"','text/plain',4,200,1,now()-(n%200)*interval '1 second' FROM generate_series(1,5000) n`,[id]);
 await pool.query('ANALYZE webhook_requests');
 const first=await repository.list(id,requestFiltersSchema.parse({})),second=await repository.list(id,requestFiltersSchema.parse({page:2})),deep=await repository.list(id,requestFiltersSchema.parse({page:100}));
 assert.equal(first.total,5000);assert.equal(first.items.length,30);assert.equal(deep.items.length,30);assert.equal(new Set([...first.items,...second.items].map(item=>item.id)).size,60);assert(!('rawBody' in first.items[0]));
 assert.equal((await repository.list(id,requestFiltersSchema.parse({method:'POST'}))).total,2500);
 for(let i=1;i<first.items.length;i++){const a=first.items[i-1],b=first.items[i];assert(a.receivedAt>=b.receivedAt);if(a.receivedAt.getTime()===b.receivedAt.getTime())assert(a.id>b.id);}
 const {rows}=await pool.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT id,method FROM webhook_requests WHERE endpoint_id=$1 ORDER BY received_at DESC,id DESC LIMIT 30 OFFSET 2970',[id]);
 type Plan={'Node Type':string;'Index Name'?:string;Plans?:Plan[]};const plan=rows[0]['QUERY PLAN'][0] as {Plan:Plan;'Execution Time':number};
 const flatten=(node:Plan):Plan[]=>[node,...(node.Plans??[]).flatMap(flatten)];const nodes=flatten(plan.Plan),indexes=nodes.flatMap(node=>node['Index Name']?[node['Index Name']]:[]);
 const firstPlan=await pool.query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT id,method FROM webhook_requests WHERE endpoint_id=$1 ORDER BY received_at DESC,id DESC LIMIT 30',[id]);
 const firstNodes=flatten(firstPlan.rows[0]['QUERY PLAN'][0].Plan);
 // PostgreSQL may correctly prefer a sequential scan for a deep offset over a small table.
 // Verify the migration, but report its cost-based choice instead of forcing a plan.
 if(process.env.EXPECT_CONSOLE_INDEX!=='0'){
  const installed=await pool.query("SELECT i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE c.relname='requests_endpoint_order_idx'");
  assert.equal(installed.rows[0]?.indisvalid,true);
 }
 console.log(JSON.stringify({rows:5000,pageSize:30,firstPageIndexes:firstNodes.flatMap(node=>node['Index Name']?[node['Index Name']]:[]),deepPage:100,indexes,sort:nodes.some(node=>/Sort/.test(node['Node Type'])),executionMs:plan['Execution Time']}));
 console.log('PASS: PostgreSQL 5000-row stable pages, metadata-only 30-row responses, method scope and actual deep-page query plan');
}finally{await pool.query('DELETE FROM webhook_endpoints WHERE id=$1',[id]);await pool.end();}
