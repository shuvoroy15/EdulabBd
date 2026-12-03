// Sample library catalogue. The frontend sends only an ISBN; the server looks
// the book up here, so a client can never invent book details.
// Replace this with real inventory management when the admin panel is built.
export const CATALOG = [
  { isbn: "9780465050659", title: "The Design of Everyday Things", author: "Don Norman", category: "Design & Innovation", copies: 3 },
  { isbn: "9780132350884", title: "Clean Code", author: "Robert C. Martin", category: "Computer Science", copies: 2 },
  { isbn: "9780374533557", title: "Thinking, Fast and Slow", author: "Daniel Kahneman", category: "Psychology", copies: 0 },
  { isbn: "9780135957059", title: "The Pragmatic Programmer", author: "David Thomas & Andrew Hunt", category: "Software Engineering", copies: 4 },
  { isbn: "9780735211292", title: "Atomic Habits", author: "James Clear", category: "Personal Development", copies: 5 },
  { isbn: "9781455586691", title: "Deep Work", author: "Cal Newport", category: "Productivity", copies: 2 },
  { isbn: "9780857197689", title: "The Psychology of Money", author: "Morgan Housel", category: "Finance", copies: 3 },
  { isbn: "9780307887894", title: "The Lean Startup", author: "Eric Ries", category: "Business & Management", copies: 1 },
];

export function findCatalogBook(isbn) {
  return CATALOG.find((book) => book.isbn === isbn) || null;
}
