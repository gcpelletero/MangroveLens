import Footer from "@components/Footer";
import Head from "next/head";
import Header from "@components/Header";
import styles from "./Layout.module.scss";

const Layout = ({
  children,
  className,
  selectedLayer,
  isSidebarExpanded = false,
  ...rest
}) => {
  return (
    <div
      className={styles.layout}
      style={{
        "--sidebar-width": isSidebarExpanded ? "280px" : "78px",
      }}
    >
      <Head>
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <Header selectedLayer={selectedLayer} />
      <main className={styles.main}>{children}</main>
    </div>
  );
};

export default Layout;
