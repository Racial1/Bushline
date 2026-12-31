package app.bushline;
import java.io.*; import java.nio.ByteBuffer; import java.security.*; import java.text.Normalizer; import java.util.Arrays;
import javax.crypto.*; import javax.crypto.spec.*;

/** The backup file. Plain Java with nothing from Android, so test/VaultCheck.java can run it on a computer.
    Head: "BLBK", version 1, the PBKDF2 rounds (4 bytes), the password's salt (16), this file's salt (16). Then pieces of up to 256 KB, each sealed with AES-256-GCM.
    A piece's nonce is its number and whether it is the last one, and the head is signed along with it, so a file that was cut short, reordered or changed is refused.
    Inside is a list of entries: key length (2 bytes), key, value length (4), value. Values stay gzipped, as the database keeps them. */
final class Vault {
  static final int ROUNDS=600000, PIECE=1<<18, HEAD=41, TAG=16, MOST=64<<20;
  static class Wrong extends IOException { Wrong(String m){ super(m); } }

  static byte[] salt(){ byte[] b=new byte[16]; new SecureRandom().nextBytes(b); return b; }
  /** Slow on purpose, so passwords are hard to guess. The phone keeps the result, not the password. */
  static byte[] key(String pass,byte[] salt,int rounds) throws GeneralSecurityException {
    PBEKeySpec s=new PBEKeySpec(Normalizer.normalize(pass,Normalizer.Form.NFC).toCharArray(),salt,rounds,256);
    try{ return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(s).getEncoded(); }finally{ s.clearPassword(); } }
  /** Every file gets its own key, so numbering the pieces from 0 each time never repeats a nonce. */
  private static SecretKeySpec fileKey(byte[] key,byte[] fileSalt) throws GeneralSecurityException {
    Mac m=Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(key,"HmacSHA256")); m.update("bushline backup 1".getBytes()); return new SecretKeySpec(m.doFinal(fileSalt),"AES"); }
  private static Cipher cipher(int mode,SecretKeySpec k,byte[] head,int n,boolean last) throws GeneralSecurityException {
    Cipher c=Cipher.getInstance("AES/GCM/NoPadding"); c.init(mode,k,new GCMParameterSpec(128,ByteBuffer.allocate(12).putInt(7,n).put(11,(byte)(last?1:0)).array())); c.updateAAD(head); return c; }

  static final class Writer implements Closeable {
    private final OutputStream out; private final SecretKeySpec k; private final byte[] head, buf=new byte[PIECE]; private int at, n; private boolean done;
    Writer(OutputStream out,byte[] key,byte[] salt,int rounds) throws IOException, GeneralSecurityException {
      byte[] own=salt(); this.out=out; k=fileKey(key,own); head=ByteBuffer.allocate(HEAD).put("BLBK".getBytes()).put((byte)1).putInt(rounds).put(salt).put(own).array(); out.write(head); }
    private void bytes(byte[] b) throws IOException { for(int o=0;o<b.length;){ if(at==PIECE) seal(false); int l=Math.min(b.length-o,PIECE-at); System.arraycopy(b,o,buf,at,l); at+=l; o+=l; } }
    private void seal(boolean last) throws IOException { try{ out.write(cipher(Cipher.ENCRYPT_MODE,k,head,n++,last).doFinal(buf,0,at)); at=0; }catch(GeneralSecurityException e){ throw new IOException(e); } }
    void add(String key,byte[] v) throws IOException { byte[] q=key.getBytes("UTF-8"); bytes(ByteBuffer.allocate(2).putShort((short)q.length).array()); bytes(q); bytes(ByteBuffer.allocate(4).putInt(v.length).array()); bytes(v); }
    /** Without this the file counts as cut short. */
    void finish() throws IOException { if(!done){ done=true; seal(true); out.flush(); } }
    public void close() throws IOException { out.close(); }
  }

  static final class Reader implements Closeable {
    private final InputStream in; private final byte[] head=new byte[HEAD], raw=new byte[PIECE+TAG]; private SecretKeySpec k; private byte[] buf=new byte[0]; private int at, n, next; private boolean last;
    Reader(InputStream in) throws IOException {
      this.in=in; if(fill(in,head,HEAD)<HEAD||head[0]!='B'||head[1]!='L'||head[2]!='B'||head[3]!='K') throw new Wrong("That isn't a Bushline backup");
      if(head[4]!=1) throw new Wrong("This backup was made by a newer Bushline. Update the app first."); if(rounds()<100000||rounds()>5000000) throw new Wrong("This backup is damaged"); }
    int rounds(){ return ByteBuffer.wrap(head).getInt(5); }
    byte[] salt(){ return Arrays.copyOfRange(head,9,25); }
    void open(byte[] key) throws IOException, GeneralSecurityException { k=fileKey(key,Arrays.copyOfRange(head,25,HEAD)); next=in.read(); piece(); }
    private static int fill(InputStream i,byte[] b,int n) throws IOException { int o=0,r; while(o<n&&(r=i.read(b,o,n-o))>0) o+=r; return o; }
    /** One byte is read ahead to know whether this is the last piece. */
    private void piece() throws IOException {
      if(next<0) throw new Wrong("This backup is incomplete"); raw[0]=(byte)next; int l=1; int r; while(l<raw.length&&(r=in.read(raw,l,raw.length-l))>0) l+=r; next=l<raw.length?-1:in.read(); last=next<0;
      try{ buf=cipher(Cipher.DECRYPT_MODE,k,head,n,last).doFinal(raw,0,l); at=0; n++; }
      catch(GeneralSecurityException e){ throw new Wrong(n==0?"Wrong password, or the file is damaged":"This backup is damaged or incomplete"); } }
    private byte[] bytes(int l) throws IOException { byte[] o=new byte[l]; for(int i=0;i<l;){ if(at==buf.length){ if(last) throw new Wrong("This backup is damaged"); piece(); continue; } int c=Math.min(l-i,buf.length-at); System.arraycopy(buf,at,o,i,c); at+=c; i+=c; } return o; }
    byte[] value;
    /** The next key, with its value in `value`, or null at the end. */
    String key() throws IOException {
      while(at==buf.length){ if(last) return null; piece(); }
      String q=new String(bytes(ByteBuffer.wrap(bytes(2)).getShort()&0xffff),"UTF-8"); int l=ByteBuffer.wrap(bytes(4)).getInt(); if(l<0||l>MOST) throw new Wrong("This backup is damaged"); value=bytes(l); return q; }
    public void close() throws IOException { in.close(); }
  }
}
