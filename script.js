// Firebase SDK 가져오기
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-analytics.js";
import { 
    getDatabase, 
    ref, 
    push, 
    set, 
    update, 
    remove, 
    onValue,
    query,
    orderByChild
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";

// Firebase 설정
const firebaseConfig = {
    apiKey: "AIzaSyDEug0K7hhUIL4UgoHi06iAYe7DeP0ezqc",
    authDomain: "heejin-todo-backend.firebaseapp.com",
    projectId: "heejin-todo-backend",
    storageBucket: "heejin-todo-backend.firebasestorage.app",
    messagingSenderId: "74705799022",
    appId: "1:74705799022:web:327d7491a872e2bc74e37f",
    measurementId: "G-M005LBEZK9",
    databaseURL: "https://heejin-todo-backend-default-rtdb.firebaseio.com/"
};

// Firebase 초기화
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getDatabase(app);

// Realtime Database 참조
const todosRef = ref(db, 'todos');

// DOM 요소들
const todoForm = document.getElementById('todoForm');
const todoInput = document.getElementById('todoInput');
const todoList = document.getElementById('todoList');
const emptyState = document.getElementById('emptyState');
const loadingState = document.getElementById('loadingState');
const totalCount = document.getElementById('totalCount');
const completedCount = document.getElementById('completedCount');
const pendingCount = document.getElementById('pendingCount');

// 할 일 데이터 배열
let todos = [];

// 초기화 - 실시간 리스너 설정
function initApp() {
    showLoading(true);
    
    // Realtime Database 실시간 리스너
    onValue(todosRef, (snapshot) => {
        todos = [];
        
        if (snapshot.exists()) {
            snapshot.forEach((childSnapshot) => {
                todos.push({
                    id: childSnapshot.key,
                    ...childSnapshot.val()
                });
            });
            
            // 최신순으로 정렬
            todos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
        
        showLoading(false);
        renderTodos();
        updateStats();
    }, (error) => {
        console.error('데이터 불러오기 실패:', error);
        showLoading(false);
    });
}

// 로딩 상태 표시
function showLoading(show) {
    if (show) {
        loadingState.style.display = 'block';
        emptyState.classList.add('hidden');
        todoList.style.display = 'none';
    } else {
        loadingState.style.display = 'none';
        todoList.style.display = 'flex';
    }
}

// 폼 제출 이벤트 (할 일 추가)
todoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const text = todoInput.value.trim();
    if (!text) return;
    
    const newTodo = {
        text: text,
        completed: false,
        createdAt: new Date().toISOString()
    };
    
    try {
        // 새로운 할 일 추가 (push로 고유 키 자동 생성)
        const newTodoRef = push(todosRef);
        await set(newTodoRef, newTodo);
        
        todoInput.value = '';
        todoInput.focus();
    } catch (error) {
        console.error('할 일 추가 실패:', error);
        alert('할 일 추가에 실패했습니다. 다시 시도해주세요.');
    }
});

// 할 일 목록 렌더링
function renderTodos() {
    todoList.innerHTML = '';
    
    if (todos.length === 0) {
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    
    todos.forEach((todo, index) => {
        const li = createTodoElement(todo, index);
        todoList.appendChild(li);
    });
}

// 할 일 요소 생성
function createTodoElement(todo, index) {
    const li = document.createElement('li');
    li.className = `todo-item ${todo.completed ? 'completed' : ''}`;
    li.dataset.id = todo.id;
    li.style.animationDelay = `${index * 0.05}s`;
    
    li.innerHTML = `
        <label class="todo-checkbox">
            <input type="checkbox" ${todo.completed ? 'checked' : ''}>
            <span class="checkmark"></span>
        </label>
        <span class="todo-text">${escapeHtml(todo.text)}</span>
        <div class="todo-actions">
            <button class="action-btn edit-btn" title="수정">✏️</button>
            <button class="action-btn delete-btn" title="삭제">🗑️</button>
        </div>
    `;
    
    // 체크박스 이벤트
    const checkbox = li.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', () => toggleComplete(todo.id, !todo.completed));
    
    // 수정 버튼 이벤트
    const editBtn = li.querySelector('.edit-btn');
    editBtn.addEventListener('click', () => startEdit(todo.id, li));
    
    // 삭제 버튼 이벤트
    const deleteBtn = li.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', () => deleteTodo(todo.id, li));
    
    return li;
}

// 완료 상태 토글
async function toggleComplete(id, completed) {
    try {
        const todoRef = ref(db, `todos/${id}`);
        await update(todoRef, { completed: completed });
    } catch (error) {
        console.error('상태 변경 실패:', error);
    }
}

// 수정 모드 시작
function startEdit(id, li) {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    
    li.classList.add('editing');
    
    const textSpan = li.querySelector('.todo-text');
    const actionsDiv = li.querySelector('.todo-actions');
    const currentText = todo.text;
    
    // 입력 필드로 교체
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'edit-input';
    input.value = currentText;
    textSpan.replaceWith(input);
    input.focus();
    input.select();
    
    // 버튼 교체
    actionsDiv.innerHTML = `
        <button class="action-btn save-btn" title="저장">✓</button>
        <button class="action-btn cancel-btn" title="취소">✕</button>
    `;
    
    const saveBtn = actionsDiv.querySelector('.save-btn');
    const cancelBtn = actionsDiv.querySelector('.cancel-btn');
    
    // 저장 함수
    const saveEdit = async () => {
        const newText = input.value.trim();
        if (newText && newText !== currentText) {
            try {
                const todoRef = ref(db, `todos/${id}`);
                await update(todoRef, { text: newText });
            } catch (error) {
                console.error('수정 실패:', error);
                alert('수정에 실패했습니다. 다시 시도해주세요.');
            }
        }
        renderTodos();
    };
    
    // 취소 함수
    const cancelEdit = () => {
        renderTodos();
    };
    
    // 이벤트 리스너
    saveBtn.addEventListener('click', saveEdit);
    cancelBtn.addEventListener('click', cancelEdit);
    
    // Enter 키로 저장, Escape 키로 취소
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
        } else if (e.key === 'Escape') {
            cancelEdit();
        }
    });
    
    // 포커스 잃으면 저장
    input.addEventListener('blur', (e) => {
        // 버튼 클릭 시에는 blur 이벤트 무시
        if (e.relatedTarget === saveBtn || e.relatedTarget === cancelBtn) {
            return;
        }
        saveEdit();
    });
}

// 할 일 삭제
async function deleteTodo(id, li) {
    li.classList.add('removing');
    
    li.addEventListener('animationend', async () => {
        try {
            const todoRef = ref(db, `todos/${id}`);
            await remove(todoRef);
        } catch (error) {
            console.error('삭제 실패:', error);
            alert('삭제에 실패했습니다. 다시 시도해주세요.');
            renderTodos();
        }
    });
}

// 통계 업데이트
function updateStats() {
    const total = todos.length;
    const completed = todos.filter(t => t.completed).length;
    const pending = total - completed;
    
    animateNumber(totalCount, total);
    animateNumber(completedCount, completed);
    animateNumber(pendingCount, pending);
}

// 숫자 애니메이션
function animateNumber(element, target) {
    const current = parseInt(element.textContent) || 0;
    if (current === target) return;
    
    const increment = target > current ? 1 : -1;
    const duration = 200;
    const steps = Math.abs(target - current);
    const stepTime = duration / steps;
    
    let value = current;
    const timer = setInterval(() => {
        value += increment;
        element.textContent = value;
        
        if (value === target) {
            clearInterval(timer);
        }
    }, stepTime);
}

// HTML 이스케이프 (XSS 방지)
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// 앱 시작
initApp();
