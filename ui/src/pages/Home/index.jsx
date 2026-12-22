import Sidebar from '../../components/Sidebar';
import PostsFeed from '../../views/PostsFeed';

const Home = () => {
  return (
    <div className="page-content page-home wrap page-grid">
      <Sidebar />
      <main className="posts">
        <PostsFeed />
      </main>
    </div>
  );
};

export default Home;
