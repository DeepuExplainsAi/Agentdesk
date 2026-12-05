from pathlib import Path
import subprocess,re,json,os,collections
root=Path('/home/user/Agentdesk')
# Never output matched values or email addresses. Reports contain counts/paths only.
patterns={
'openbot':re.compile(rb'openbot',re.I),
'nightly':re.compile(rb'nightly',re.I),
'emails':re.compile(rb'\b[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,253}\.[A-Z]{2,63}\b',re.I),
'keyWord':re.compile(rb'\bkeys?\b',re.I),
'credentialShaped':re.compile(rb'(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----)')}
private=[]
if (root/'.env').is_file():
 for l in (root/'.env').read_text().splitlines():
  if not l.strip()or l.lstrip().startswith('#')or '='not in l:continue
  k,v=l.removeprefix('export ').split('=',1);v=v.strip().strip('\"\'')
  if re.search(r'key|token|password|secret|credential',k,re.I)and len(v)>=8:private.append(v.encode())
tracked=set(subprocess.check_output(['git','ls-files','-z'],cwd=root).decode().split('\0'))
def empty():return {'files':0,'textFiles':0,'binaryOrNonUTF8Files':0,'matchedLines':{k:0 for k in patterns},'occurrences':{k:0 for k in patterns},'actualPrivateValueFiles':0,'credentialShapedFiles':0}
def examine(b,stats):
 stats['files']+=1
 exact=any(v in b for v in private)
 if exact:stats['actualPrivateValueFiles']+=1
 try:
  if b'\0'in b:raise ValueError()
  b.decode('utf8')
 except (ValueError,UnicodeDecodeError):stats['binaryOrNonUTF8Files']+=1;return {},exact
 stats['textFiles']+=1;counts={}
 for k,p in patterns.items():
  occ=len(p.findall(b));lines=sum(bool(p.search(l))for l in b.splitlines())if occ else 0
  stats['occurrences'][k]+=occ;stats['matchedLines'][k]+=lines
  if occ:counts[k]={'occurrences':occ,'lines':lines}
 if 'credentialShaped'in counts:stats['credentialShapedFiles']+=1
 return counts,exact
work={k:empty()for k in ['tracked','ignoredDependencies','ignoredWorkspaceData','otherUntracked']};details=[];untracked_candidates=[]
for path,dirs,files in os.walk(root,followlinks=False):
 if Path(path)==root:dirs[:]=[d for d in dirs if d!='.git']
 for name in files:
  p=Path(path)/name
  if p.is_symlink()or not p.is_file():continue
  rel=str(p.relative_to(root));category='tracked'if rel in tracked else 'ignoredDependencies'if rel.startswith('node_modules/')else 'ignoredWorkspaceData'if rel.startswith('.agentdesk/')else 'otherUntracked'
  counts,exact=examine(p.read_bytes(),work[category])
  if category=='tracked'and counts:details.append({'path':rel,'matches':counts})
  if category!='tracked'and 'credentialShaped'in counts:untracked_candidates.append({'path':rel,'occurrences':counts['credentialShaped']['occurrences']})
  if exact and category=='tracked':details.append({'path':rel,'actualPrivateValuePresent':True})
print('Working-tree text and exact-private-value scan completed',flush=True)
paths={}
for line in subprocess.check_output(['git','rev-list','--objects','--all'],cwd=root).decode().splitlines():
 a=line.split(' ',1)
 if len(a)>1:paths[a[0]]=a[1]
objects=[]
for line in subprocess.check_output(['git','cat-file','--batch-all-objects','--batch-check=%(objectname) %(objecttype) %(objectsize)'],cwd=root).decode().splitlines():
 oid,kind,size=line.split()
 if kind in ['blob','commit','tag']:objects.append((oid,kind,int(size)))
proc=subprocess.Popen(['git','cat-file','--batch'],cwd=root,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
history={k:empty()for k in ['blob','commit','tag']};hdetails=[]
for oid,kind,size in objects:
 proc.stdin.write((oid+'\n').encode());proc.stdin.flush();header=proc.stdout.readline();b=proc.stdout.read(size);assert proc.stdout.read(1)==b'\n'
 counts,exact=examine(b,history[kind])
 if counts:hdetails.append({'object':oid,'type':kind,'path':paths.get(oid),'matches':counts})
 if exact:hdetails.append({'object':oid,'type':kind,'path':paths.get(oid),'actualPrivateValuePresent':True})
proc.stdin.close();assert proc.wait()==0
refs=subprocess.check_output(['git','for-each-ref','--format=%(refname)'],cwd=root)
refcounts={k:len(p.findall(refs))for k,p in patterns.items()}
result={'snapshotHead':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root).decode().strip(),'scope':'Entire on-disk working tree including ignored dependencies/data/private env; excludes .git internal files and symlinks. Text grep skips binary/non-UTF8 files. Exact current private-environment values are additionally checked against ALL bytes. History scans every locally stored blob/commit/tag via batch-all-objects, including unreachable objects; each distinct object counted once, not once per commit. All local ref names counted separately. Remote-only history, screenshot OCR and unknown/encrypted credentials are not covered. Snapshot precedes Round10 generated reports to avoid self-inflated grep counts. No matched values or email addresses are reported.','queries':{k:p.pattern.decode()for k,p in patterns.items()},'workingTree':work,'trackedFindings':details,'untrackedCredentialCandidates':untracked_candidates,'privateValuesCompared':len(private),'history':history,'historyFindings':hdetails,'localRefNameOccurrences':refcounts,'referenceScreenshots':{'contactSheetDirectory':'docs/reference/','contactSheetJPGs':len(list((root/'docs/reference').glob('*.jpg'))),'fullSizeDirectory':'docs/reference/full/','fullSizePNGs':len(list((root/'docs/reference/full').rglob('*.png'))),'runtimeImportsClaimed':False},'interpretation':'Email and key-word matches include author metadata, dependency licenses, protocol/schema names and fixture examples; these are not confirmed leaks. Credential-shaped patterns are candidates, not validation of live secrets. The ignored .env currently contains no assignments, so zero actual private values were available for exact comparison; zero exact matches is vacuous, not a secret-free guarantee. Pattern-based results are separately reported. No values were copied. Nothing deleted, moved, rewritten or redacted in the repository or history by this scan.'}
Path('/tmp/round10-hygiene.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items()if k in ['snapshotHead','workingTree','history','localRefNameOccurrences','referenceScreenshots']},indent=2),flush=True)
