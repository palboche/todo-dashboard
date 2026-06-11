const express = require('express');
const app = express();
const port = 3000;

//데이터베이스인 sqlite3을 가져와서 서버가 닫혀도 입력된 정보를 저장하게 했습니다
const sqlite3 = require('sqlite3').verbose();
//프로젝트 파일 내에 todo.db라는 데이터베이스 파일을 생성했습니다
const db = new sqlite3.Database('./todo.db');

//화면에 내용을 그리는 수단을 HTML이 아닌 데이터베이스에 접근할 수 있는 EJS 템플릿 엔진으로 사용합니다.
app.set('view engine', 'ejs');

//내가 서버에 입력한 내용을 서버가 읽을 때, 글자가 깨지지 않게 해주는 인코딩 미들웨어를 사용합니다
app.use(express.urlencoded({ extended: true }));

// 데이터베이스 내에 내가 웹페이지에서 쓴 정보를 담아줄 테이블을 만드는 코드입니다
//db.serialize: 데이터베이스 명령을 적은 순서대로 하나씩 실행하겠다는 뜻입니다
db.serialize(() => {
  //db.run(): 괄호 안의 SQL문을 실행하는 코드입니다
  //CREATE TABLE IF NOT EXISTS tasks: tasks라는 이름의 테이블이 없다면, 새로 하나 만드는 코드입니다.
  //id INTEGER PRIMARY KEY AUTOINCREMENT: 각 할 일마다 고유한 번호(= id)를 주고, 새로운 게 들어올 때마다 1번,2번,3번 순으로 번호를 붙여서 서버가 각 할 일을 구분하게 했습니다
  //text 칸을 NOT NULL로 둠으로써 할 일의 내용을 반드시 작성하도록 했습니다.
  //priority TEXT, category TEXT, dday TEXT, : 우선순위, 카테고리, 마감일 날짜를 저장할 칸들입니다.
  //done INTEGER DEFAULT 0 : 완료 여부(done) 칸을 만들고, 할 일을 처음 작성할 때는 일을 끝마친 상태가 아니니까 기본값을 0으로 설정했습니다.
  //(할 일을 끝내면 1로 바뀝니다)
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      priority TEXT,
      category TEXT,
      dday TEXT,
      done INTEGER DEFAULT 0
    )
  `);
});


app.get('/', (req, res) => {
  //검색창에 검색어를 치고 검색을 누르면 주소창 뒤에 붙어있는 검색어 단어를 추출해 keyword 변수에 저장합니다.
  const keyword = req.query.keyword; 
  
  // SQL 쿼리를 하나로 합쳐서 가독성을 높였습니다.
  let query = `SELECT * FROM tasks ORDER BY dday ASC`;
  let params = [];

  if (keyword) {
    query = `SELECT * FROM tasks WHERE text LIKE ? ORDER BY dday ASC`;
    params = [`%${keyword}%`];
  }

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).send("DB 오류");

    // 실시간 완료율 계산 
    const total = rows.length;
    const completed = rows.filter(task => task.done === 1).length;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

    // 미완료 항목 중 랜덤으로 1개 추출
    const uncompleted = rows.filter(task => !task.done);
    const randomTask = uncompleted.length > 0 ? uncompleted[Math.floor(Math.random() * uncompleted.length)] : null;

    // EJS로 데이터들을 한꺼번에 전달
    res.render('index', { 
      tasks: rows, 
      progress: progress, 
      randomTask: randomTask 
    });
  });
});

// 할 일 추가
app.post('/add', (req, res) => {
  const { newTask, priority, category, dday } = req.body;
  if (newTask) {
    db.run(`INSERT INTO tasks (text, priority, category, dday) VALUES (?, ?, ?, ?)`, 
      [newTask, priority, category, dday], () => res.redirect('/'));
  } else {
    res.redirect('/');
  }
});

// 할 일 삭제
app.get('/delete/:id', (req, res) => {
  db.run(`DELETE FROM tasks WHERE id = ?`, [req.params.id], () => res.redirect('/'));
});

// 완료 여부 토글
app.get('/toggle/:id', (req, res) => {
  db.run(`UPDATE tasks SET done = 1 - done WHERE id = ?`, [req.params.id], () => res.redirect('/'));
});

app.listen(port, () => console.log(`서버 작동 중: http://localhost:${port}`));