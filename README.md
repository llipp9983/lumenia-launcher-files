# lumenia-launcher-files

루메니아 런처(Helios)가 읽는 배포 파일입니다.

- `distribution.json`: 런처가 읽는 서버/모드 정보
- 모드 jar: Releases (`mods-vN`) 첨부파일

## 모드 업데이트
1. 새 Release(`mods-v2`)를 만들어 jar를 올립니다.
2. `tools/gen-distribution.mjs`의 `TAG`를 바꾸고 실행합니다: `node tools/gen-distribution.mjs <jar폴더> distribution.json`
3. `distribution.json`을 커밋·푸시합니다.
