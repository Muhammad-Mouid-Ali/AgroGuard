import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Process from "@/components/Home/Process";
import Services from "@/components/Home/Services";
import Image from "next/image";

export default function Home() {
  return (
    <>
      <Header />
      <Services />
      <Process />
      <Footer />
      </>
  
  );
}
