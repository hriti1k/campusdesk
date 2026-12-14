import java.util.*;
public class StudentManager {
    record Student(int id,String name,double marks) {}
    final Map<Integer,Student> students=new LinkedHashMap<>();
    void add(int id,String name,double marks){
        if(id<=0||name.isBlank()||!Double.isFinite(marks)||marks<0||marks>100)throw new IllegalArgumentException("Invalid student");
        if(students.putIfAbsent(id,new Student(id,name,marks))!=null)throw new IllegalArgumentException("Duplicate ID");
    }
    boolean remove(int id){return students.remove(id)!=null;}
    double average(){return students.values().stream().mapToDouble(Student::marks).average().orElse(0);}
    public static void main(String[] args){
        StudentManager m=new StudentManager();m.add(1,"Sample A",80);m.add(2,"Sample B",90);
        if(m.average()!=85||m.students.size()!=2)throw new AssertionError();
        m.students.values().forEach(System.out::println);
        if(!m.remove(1)||m.remove(99)||m.average()!=90)throw new AssertionError();
        System.out.println("All examples passed");
    }
}
